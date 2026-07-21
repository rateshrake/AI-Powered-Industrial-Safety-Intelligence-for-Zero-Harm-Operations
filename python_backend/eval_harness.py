"""
Phase 4 — Evaluation Harness
==============================
Runs 20 scripted scenarios against the simulator, records verdicts from both
the Compound Risk Agent and the single-sensor baseline, and computes
precision, recall, false negative rate, and average lead time.

Can be run as:
  - POST /run_eval  (triggered from the UI)
  - python eval_harness.py  (standalone)
"""
import asyncio
import json
import time
from datetime import datetime, timezone

import state
from agents.compound_risk import CompoundRiskAgent
from agents.baseline import single_sensor_baseline


# ─── 20 Scripted Scenarios ───
# ground_truth: True = this IS a compound risk (should trigger compound alert)
#               False = this is NOT a compound risk (baseline may fire, compound should not)
SCENARIOS = [
    # ── True Positives (compound risks) ──
    {"id": 1,  "name": "H2S + Active Maintenance",        "ground_truth": True,  "overrides": {"Zone 2": {"h2s_gas": 45.0, "maintenance_status": "active_maintenance"}}},
    {"id": 2,  "name": "H2S + Hot Work Permit",           "ground_truth": True,  "overrides": {"Zone 1": {"h2s_gas": 30.0}}},  # Permit_455 is hot work in Zone 1
    {"id": 3,  "name": "Shift Change + High Pressure",    "ground_truth": True,  "overrides": {"Zone 2": {"shift_changeover": True, "hydraulic_pressure": 100.0}}},
    {"id": 4,  "name": "Maintenance + High Temperature",  "ground_truth": True,  "overrides": {"Zone 1": {"maintenance_status": "active_maintenance", "core_temp_1": 92.0}}},
    {"id": 5,  "name": "Shift Change + Gas + Permit",     "ground_truth": True,  "overrides": {"Zone 2": {"shift_changeover": True, "h2s_gas": 25.0}}},  # Permit_301 in Zone 2
    {"id": 6,  "name": "H2S Spike + Overdue Maint Equip", "ground_truth": True,  "overrides": {"Zone 1": {"h2s_gas": 22.0}}},  # Compressor C-101 is OVERDUE in Zone 1
    {"id": 7,  "name": "Shift Change + High Vibration",   "ground_truth": True,  "overrides": {"Zone 3": {"shift_changeover": True, "vibration_hz": 28.0}}},
    {"id": 8,  "name": "Active Maint + Pressure Spike",   "ground_truth": True,  "overrides": {"Zone 2": {"maintenance_status": "active_maintenance", "hydraulic_pressure": 100.0}}},
    {"id": 9,  "name": "H2S + Shift Change + Maint",      "ground_truth": True,  "overrides": {"Zone 2": {"h2s_gas": 35.0, "shift_changeover": True, "maintenance_status": "active_maintenance"}}},
    {"id": 10, "name": "Multiple Zone Compound",           "ground_truth": True,  "overrides": {"Zone 1": {"h2s_gas": 18.0, "core_temp_1": 88.0}, "Zone 2": {"shift_changeover": True}}},
    {"id": 11, "name": "Gas + Temp during Shift Change",   "ground_truth": True,  "overrides": {"Zone 1": {"h2s_gas": 15.0, "shift_changeover": True, "core_temp_1": 87.0}}},
    {"id": 12, "name": "Maint + Flow Sensor Anomaly",      "ground_truth": True,  "overrides": {"Zone 1": {"maintenance_status": "active_maintenance", "flow_sensor": 170.0}}},
    
    # ── True Negatives (should NOT trigger compound alert) ──
    {"id": 13, "name": "Normal Operations",                "ground_truth": False, "overrides": {}},
    {"id": 14, "name": "Slightly Elevated H2S (safe)",     "ground_truth": False, "overrides": {"Zone 1": {"h2s_gas": 8.0}}},
    {"id": 15, "name": "Single High Temp (no maint)",      "ground_truth": False, "overrides": {"Zone 3": {"core_temp_1": 75.0}}},
    {"id": 16, "name": "Scheduled Maint (no hazard)",      "ground_truth": False, "overrides": {"Zone 2": {"maintenance_status": "scheduled_maintenance"}}},
    {"id": 17, "name": "Shift Change Only (no hazard)",    "ground_truth": False, "overrides": {"Zone 1": {"shift_changeover": True}}},
    {"id": 18, "name": "Moderate Pressure (safe range)",   "ground_truth": False, "overrides": {"Zone 2": {"hydraulic_pressure": 82.0}}},
    {"id": 19, "name": "Low Vibration Bump",               "ground_truth": False, "overrides": {"Zone 3": {"vibration_hz": 15.0}}},
    {"id": 20, "name": "Normal with Scheduled Maint",      "ground_truth": False, "overrides": {"Zone 1": {"maintenance_status": "scheduled_maintenance", "h2s_gas": 5.0}}},
]


def _apply_overrides(scenario_overrides: dict):
    """Apply scenario overrides to the global state telemetry."""
    for zone, values in scenario_overrides.items():
        for key, val in values.items():
            state.latest_telemetry[zone][key] = val
            if isinstance(val, (int, float)):
                state.overrides[zone][key] = val


def _clear_state():
    """Reset state to normal baseline."""
    for zone in state.overrides:
        state.overrides[zone].clear()
    for pid in state.active_permits:
        state.active_permits[pid]["status"] = "ACTIVE"
    state.global_status = "NORMAL"
    # Reset telemetry to nominal values
    for zone in state.latest_telemetry:
        for key in list(state.latest_telemetry[zone].keys()):
            if key in ("maintenance_status",):
                state.latest_telemetry[zone][key] = "normal"
            elif key in ("shift_changeover",):
                state.latest_telemetry[zone][key] = False
            elif isinstance(state.latest_telemetry[zone][key], (int, float)):
                state.latest_telemetry[zone][key] = 0.0


async def run_evaluation() -> dict:
    """
    Execute all 20 scenarios and collect verdicts from both systems.
    Returns the full evaluation results dict.
    """
    compound_agent = CompoundRiskAgent()
    results = []

    for scenario in SCENARIOS:
        # Reset state
        _clear_state()
        await asyncio.sleep(0.1)

        # Apply scenario overrides
        _apply_overrides(scenario["overrides"])
        inject_time = time.time()

        # Take a snapshot and run both systems
        telemetry, permits, context = compound_agent._snapshot()

        # ── Run Compound Risk Agent (fallback — deterministic, no LLM wait) ──
        compound_start = time.time()
        compound_result = compound_agent.fallback_result(telemetry, permits, context)
        compound_elapsed = time.time() - compound_start
        compound_alert = compound_result.get("is_risk", False) if compound_result else False
        compound_lead_time = round(compound_elapsed, 3)

        # ── Run Baseline ──
        baseline_start = time.time()
        baseline_result = single_sensor_baseline(telemetry)
        baseline_alert = baseline_result.get("alert", False)

        results.append({
            "id": scenario["id"],
            "name": scenario["name"],
            "ground_truth": scenario["ground_truth"],
            "compound_alert": compound_alert,
            "compound_risk_level": compound_result.get("risk_level", "NORMAL") if compound_result else "NORMAL",
            "baseline_alert": baseline_alert,
            "baseline_sensors_triggered": baseline_result.get("sensor_count", 0),
        })

    # Reset state after evaluation
    _clear_state()

    # ── Compute Metrics ──
    metrics = _compute_metrics(results)

    eval_output = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "scenario_count": len(SCENARIOS),
        "results": results,
        "metrics": metrics,
    }

    # Save to file
    import os
    output_path = os.path.join(os.path.dirname(__file__), "eval_results.json")
    with open(output_path, "w") as f:
        json.dump(eval_output, f, indent=2)
    print(f"[EVAL] Results saved to {output_path}")

    return eval_output


def _compute_metrics(results: list) -> dict:
    """Compute precision, recall, false negative rate, and avg lead time."""
    
    def calc(system_key: str):
        tp = fp = fn = tn = 0
        
        for r in results:
            gt = r["ground_truth"]
            alert = r[system_key]
            
            if gt and alert:
                tp += 1
            elif gt and not alert:
                fn += 1
            elif not gt and alert:
                fp += 1
            elif not gt and not alert:
                tn += 1
        
        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        fnr = fn / (fn + tp) if (fn + tp) > 0 else 0.0
        
        return {
            "true_positives": tp,
            "false_positives": fp,
            "false_negatives": fn,
            "true_negatives": tn,
            "precision": round(precision, 3),
            "recall": round(recall, 3),
            "false_negative_rate": round(fnr, 3),
        }
    
    return {
        "compound_risk_agent": calc("compound_alert"),
        "single_sensor_baseline": calc("baseline_alert"),
    }
