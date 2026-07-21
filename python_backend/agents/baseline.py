"""
Phase 2b — Single-Sensor Baseline Comparator

A deliberately simple, rule-based strawman that checks INDIVIDUAL sensor
thresholds independently.  No LLM, no cross-correlation, no compound logic.
This exists solely as a comparison target for the Compound Risk Agent
in the Phase 4 evaluation harness.
"""
import asyncio
import json
from datetime import datetime, timezone

import state
from config import AGENT_EVAL_INTERVAL


# Same limits used by the reflex layer — each sensor checked independently
SENSOR_LIMITS = {
    "h2s_gas": 20.0,
    "core_temp_1": 90.0,
    "core_temp_2": 90.0,
    "core_temp_3": 90.0,
    "ir_sensor": 60.0,
    "electrochemical": 15.0,
    "hydraulic_pressure": 95.0,
    "flow_sensor": 160.0,
    "moisture": 70.0,
    "vibration_hz": 25.0,
    "humidity": 80.0,
    "pressure_sensor": 115.0,
    "catalytic_sensor": 20.0,
}


def single_sensor_baseline(telemetry: dict) -> dict:
    """
    Pure if/else — returns ALERT if ANY single sensor exceeds its threshold.
    Returns a verdict dict with alert status and details.
    """
    alerts = []
    for zone, readings in telemetry.items():
        for sensor_name, limit in SENSOR_LIMITS.items():
            value = readings.get(sensor_name, 0.0)
            if isinstance(value, (int, float)) and value > limit:
                alerts.append({
                    "zone": zone,
                    "sensor": sensor_name,
                    "value": round(value, 1),
                    "threshold": limit,
                })

    is_alert = len(alerts) > 0
    return {
        "ts": datetime.now(timezone.utc).isoformat(),
        "alert": is_alert,
        "triggered_sensors": alerts,
        "sensor_count": len(alerts),
    }


async def baseline_loop():
    """Run the baseline comparator on the same cadence as the AI agents."""
    print("[BASELINE] Single-sensor baseline comparator started")
    await asyncio.sleep(5)  # let telemetry populate first

    while True:
        try:
            telemetry = json.loads(json.dumps(state.latest_telemetry))
            verdict = single_sensor_baseline(telemetry)

            # Record for Phase 4 metrics
            state.baseline_verdicts.append(verdict)
            # Keep max 500 entries
            if len(state.baseline_verdicts) > 500:
                state.baseline_verdicts.pop(0)

            # Log to agent feed
            if verdict["alert"]:
                sensor_list = ", ".join(
                    f"{a['sensor']}={a['value']} in {a['zone']}"
                    for a in verdict["triggered_sensors"][:3]
                )
                state.add_agent_log(
                    "WARNING",
                    "Baseline",
                    f"ALERT — {verdict['sensor_count']} sensor(s) above threshold: {sensor_list}",
                )
            else:
                state.add_agent_log(
                    "INFO",
                    "Baseline",
                    "No single-sensor threshold exceeded — NO ALERT",
                )
        except Exception as e:
            print(f"[BASELINE] error: {e}")

        await asyncio.sleep(AGENT_EVAL_INTERVAL)
