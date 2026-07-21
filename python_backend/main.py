"""
Industrial Digital Twin — FastAPI Backend (Modular Multi-Agent Architecture)

Layers:
  1. Simulated IoT Ingestion  → sensors/publishers.py
  2. Enterprise Data           → enterprise/data.py
  3. Autonomous AI Agents (6)  → agents/*.py
  4. WebSocket Gateway          → this file (/ws endpoint)
"""
import asyncio
import json
from datetime import datetime, timezone

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx

# Local modules
import state
from config import WS_FPS
from enterprise.data import seed_enterprise_data
from sensors.publishers import (
    simulation_server_poller,
    telemetry_consumer,
)
from agents.compound_risk import CompoundRiskAgent
from agents.permit_intel import PermitIntelAgent
from agents.emergency import EmergencyResponseAgent
from agents.incident_pattern import IncidentPatternAgent
from agents.compliance import ComplianceAuditAgent
from agents.geospatial import GeospatialHeatmapAgent
from agents.baseline import baseline_loop

# ─── FastAPI App ───
app = FastAPI(title="Industrial Digital Twin — Multi-Agent Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── REST endpoints ───

class OverrideRequest(BaseModel):
    zone: str
    sensor: str
    value: float


@app.post("/override")
async def set_override(req: OverrideRequest):
    if req.zone not in state.overrides:
        raise HTTPException(status_code=400, detail=f"Invalid zone: {req.zone}")
    state.overrides[req.zone][req.sensor] = req.value
    # Instantly apply so UI updates immediately even if Simulation Server is down
    if req.sensor in state.latest_telemetry[req.zone]:
        state.latest_telemetry[req.zone][req.sensor] = req.value
    return {"message": f"Override set: {req.zone}/{req.sensor} → {req.value}"}


@app.post("/clear_overrides")
async def clear_overrides():
    for zone in state.overrides:
        state.overrides[zone].clear()
    # Reset permits back to ACTIVE
    for pid in state.active_permits:
        state.active_permits[pid]["status"] = "ACTIVE"
    state.global_status = "NORMAL"
    state.agent_actions.clear()
    state.agent_logs.clear()
    state.heatmap_zones.clear()
    return {"message": "All overrides and state cleared"}


@app.post("/scenario/maintenance_gas")
async def scenario_maintenance_gas():
    """Scenario: Active Maintenance + Gas Spike in Zone 2."""
    # Apply overrides locally for instant effect
    state.overrides["Zone 2"]["h2s_gas"] = 85.0
    state.latest_telemetry["Zone 2"]["h2s_gas"] = 85.0
    state.latest_telemetry["Zone 2"]["maintenance_status"] = "active_maintenance"
    # Also forward to Node server
    async with httpx.AsyncClient() as client:
        try:
            await client.post("http://localhost:5000/api/scenario/maintenance_gas", timeout=2.0)
        except Exception:
            pass
    state.add_agent_log("WARNING", "System", "Scenario triggered: Active Maintenance + Gas Spike in Zone 2")
    return {"message": "Scenario: Maintenance + Gas Spike activated"}


@app.post("/scenario/shift_pressure")
async def scenario_shift_pressure():
    """Scenario: Shift Changeover + Elevated Pressure."""
    state.overrides["Zone 2"]["hydraulic_pressure"] = 115.0
    state.latest_telemetry["Zone 2"]["hydraulic_pressure"] = 115.0
    state.latest_telemetry["Zone 2"]["shift_changeover"] = True
    state.overrides["Zone 1"]["flow_sensor"] = 190.0
    state.latest_telemetry["Zone 1"]["flow_sensor"] = 190.0
    async with httpx.AsyncClient() as client:
        try:
            await client.post("http://localhost:5000/api/scenario/shift_pressure", timeout=2.0)
        except Exception:
            pass
    state.add_agent_log("WARNING", "System", "Scenario triggered: Shift Changeover + Pressure Spike")
    return {"message": "Scenario: Shift Change + Pressure Spike activated"}


@app.get("/api/sensors")
async def get_sensors():
    """Backward-compat REST endpoint — returns sensor list for the sidebar."""
    sensors = []
    for zone, readings in state.latest_telemetry.items():
        for sensor_name, value in readings.items():
            sensors.append({
                "name": sensor_name,
                "zone": zone,
                "value": round(value, 1),
            })
    return sensors


@app.get("/api/state")
async def get_full_state():
    """Full state snapshot via REST (debugging / fallback)."""
    return _build_state()


# ─── Evaluation Harness (Phase 4) ───

_eval_results_cache: dict = {}


@app.post("/run_eval")
async def run_eval():
    """Trigger the 20-scenario evaluation harness."""
    global _eval_results_cache
    from eval_harness import run_evaluation
    state.add_agent_log("INFO", "System", "Evaluation harness started — running 20 scenarios...")
    results = await run_evaluation()
    _eval_results_cache = results
    state.add_agent_log("INFO", "System",
        f"Evaluation complete — Compound Agent precision: {results['metrics']['compound_risk_agent']['precision']}, "
        f"recall: {results['metrics']['compound_risk_agent']['recall']}")
    return results


@app.get("/api/eval_results")
async def get_eval_results():
    """Return cached evaluation results (or empty if not yet run)."""
    if not _eval_results_cache:
        # Try loading from file
        import os
        path = os.path.join(os.path.dirname(__file__), "eval_results.json")
        if os.path.exists(path):
            import json as _json
            with open(path) as f:
                return _json.load(f)
        return {"error": "No evaluation results yet. Trigger via POST /run_eval."}
    return _eval_results_cache


# ─── WebSocket Gateway (Layer 4) ───

def _build_state() -> dict:
    return {
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "global_status": state.global_status,
        "telemetry": state.latest_telemetry,
        "active_permits": {k: v["status"] for k, v in state.active_permits.items()},
        "agent_actions": state.agent_actions,
        "agent_logs": state.agent_logs,
        "heatmap_zones": state.heatmap_zones,
    }


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            await websocket.send_json(_build_state())
            await asyncio.sleep(1 / WS_FPS)
    except WebSocketDisconnect:
        print("Client disconnected")


# ─── Startup ───

@app.on_event("startup")
async def startup_event():
    # Seed enterprise mock data
    seed_enterprise_data()
    state.add_agent_log("INFO", "System", "Enterprise data loaded — permits, maintenance, shifts, incidents, compliance")

    # Layer 1 — Sensor Publishers
    asyncio.create_task(simulation_server_poller())
    asyncio.create_task(telemetry_consumer())
    state.add_agent_log("INFO", "System", "IoT sensor poller connected to Simulation Server")

    # Layer 3 — Autonomous AI Agents
    agents = [
        CompoundRiskAgent(),
        PermitIntelAgent(),
        EmergencyResponseAgent(),
        IncidentPatternAgent(),
        ComplianceAuditAgent(),
        GeospatialHeatmapAgent(),
    ]
    for agent in agents:
        asyncio.create_task(agent.run_forever())

    state.add_agent_log("INFO", "System", f"All {len(agents)} AI agents online — monitoring started")

    # Layer 3b — Baseline comparator (Phase 2: strawman for comparison)
    asyncio.create_task(baseline_loop())
    state.add_agent_log("INFO", "System", "Single-sensor baseline comparator online")

    print(f"Backend started — {len(agents)} agents + baseline, Simulation Poller, WebSocket at /ws")
