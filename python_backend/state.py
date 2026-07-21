"""
Global shared state — single source of truth for every module.

All mutable state lives here so agents, publishers, and the WebSocket
gateway read/write the same objects without circular imports.
"""
import asyncio
from datetime import datetime, timezone


# ---------- Pub/Sub queue (simulated MQTT broker) ----------
telemetry_queue: asyncio.Queue = asyncio.Queue()
threshold_alert_event: asyncio.Event = asyncio.Event()


# ---------- Latest telemetry snapshot (written by consumer) ----------
latest_telemetry: dict = {
    "Zone 1": {},
    "Zone 2": {},
    "Zone 3": {},
}

# ---------- Slider overrides from the UI ----------
overrides: dict = {
    "Zone 1": {},
    "Zone 2": {},
    "Zone 3": {},
}

# ---------- Enterprise data (permits, maintenance, shifts, incidents) ----------
# Populated by enterprise/data.py — kept here so every agent can read it.
active_permits: dict = {}
maintenance_schedule: list = []
shift_roster: list = []
incident_history: list = []
compliance_records: list = []

# ---------- Agent output ----------
global_status: str = "NORMAL"
agent_actions: list = []          # list of action dicts pushed by agents
agent_logs: list = []             # human-readable log lines for the UI
heatmap_zones: list = []          # geospatial risk overlay data

# ---------- Verdict tracking (Phase 2/4: compound vs baseline comparison) ----------
compound_verdicts: list = []      # recorded by CompoundRiskAgent
baseline_verdicts: list = []      # recorded by single_sensor_baseline


def add_agent_log(level: str, source: str, message: str):
    """Append a timestamped log entry visible on the frontend."""
    agent_logs.append({
        "ts": datetime.now(timezone.utc).strftime("%H:%M:%S"),
        "level": level,
        "source": source,
        "message": message,
    })
    # Keep last 200 entries
    if len(agent_logs) > 200:
        agent_logs.pop(0)
