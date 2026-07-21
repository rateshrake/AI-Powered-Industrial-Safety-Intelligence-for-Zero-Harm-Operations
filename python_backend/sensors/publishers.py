"""
Sensor Publishers — polls the Node.js Simulation Server for IoT data.

Fetches data every SENSOR_PUBLISH_INTERVAL seconds.
If the UI has pushed an override via POST /override, that value is used instead of the simulated value.
"""
import asyncio
import httpx
from config import SENSOR_PUBLISH_INTERVAL
from state import telemetry_queue, overrides


async def simulation_server_poller():
    """Polls the central Node.js simulation server and feeds telemetry queue."""
    async with httpx.AsyncClient() as client:
        while True:
            try:
                # Fetch live simulated sensors from Node server
                resp = await client.get("http://localhost:5000/api/sensors", timeout=3.0)
                if resp.status_code == 200:
                    payload = resp.json()
                    
                    # Handle both old (plain array) and new ({sensors, zone_ops}) formats
                    if isinstance(payload, list):
                        sensors = payload
                        zone_ops = {}
                    else:
                        sensors = payload.get("sensors", [])
                        zone_ops = payload.get("zone_ops", {})
                    
                    # Group by zone
                    zones = {"Zone 1": {}, "Zone 2": {}, "Zone 3": {}}
                    for s in sensors:
                        z = s.get("zone")
                        n = s.get("name")
                        v = s.get("value")
                        if z in zones and n is not None:
                            # Apply override if it exists, otherwise use simulated value
                            zones[z][n] = overrides[z].get(n, round(float(v), 1))
                    
                    # Inject per-zone operational state (maintenance_status, shift_changeover)
                    for z_name in zones:
                        ops = zone_ops.get(z_name, {})
                        zones[z_name]["maintenance_status"] = ops.get("maintenance_status", "normal")
                        zones[z_name]["shift_changeover"] = ops.get("shift_changeover", False)
                            
                    # Push each zone to telemetry queue
                    for z_name, data in zones.items():
                        if data:
                            data["zone"] = z_name
                            await telemetry_queue.put(data)
            except Exception as e:
                print(f"Error polling simulation server: {e}")
                
            await asyncio.sleep(SENSOR_PUBLISH_INTERVAL)


async def telemetry_consumer():
    """Drain the queue and update the latest_telemetry snapshot."""
    import state
    from datetime import datetime, timezone
    
    ZONE_COORDINATES = {
        "Zone 1": [1.0, -1.0, 0.0],
        "Zone 2": [-2.0, -1.0, 0.0],
        "Zone 3": [-0.5, 4.0, 0.0],
    }

    while True:
        data = await state.telemetry_queue.get()
        zone = data.pop("zone")
        state.latest_telemetry[zone].update(data)
        
        # --- Reflex Layer (Sub-second emergency response) ---
        reflex_triggered = False
        reflex_reasons = []
        
        if data.get("h2s_gas", 0) > 25.0:
            reflex_triggered = True
            reflex_reasons.append(f"H2S Gas > 25ppm ({data['h2s_gas']}ppm)")
            
        if data.get("core_temp_1", 0) > 95.0 or data.get("core_temp_2", 0) > 95.0 or data.get("core_temp_3", 0) > 95.0:
            core_val = max(data.get("core_temp_1", 0), data.get("core_temp_2", 0), data.get("core_temp_3", 0))
            reflex_triggered = True
            reflex_reasons.append(f"Core Temp > 95°C ({core_val}°C)")
            
        if data.get("hydraulic_pressure", 0) > 100.0:
            reflex_triggered = True
            reflex_reasons.append(f"Pressure > 100 PSI ({data['hydraulic_pressure']} PSI)")
            
        if reflex_triggered:
            state.global_status = "CRITICAL"
            reason_str = " | ".join(reflex_reasons)
            action_desc = f"INSTANT EVACUATION TRIGGERED in {zone} due to {reason_str}"
            
            # Prevent spamming the same log every 500ms
            if not any(a.get("action_taken") == action_desc for a in state.agent_actions[-5:]):
                state.add_agent_log("CRITICAL", "Reflex System", action_desc)
                state.agent_actions.append({
                    "agent": "Reflex System",
                    "zone_id": zone,
                    "coordinates": ZONE_COORDINATES.get(zone, [0, 0, 0]),
                    "risk_level": "CRITICAL",
                    "action_taken": action_desc,
                    "compound_factors": reflex_reasons,
                    "business_impact": {"downtime_saved": "N/A", "roi_usd": "Priceless (Lives Saved)"},
                    "ts": datetime.now(timezone.utc).isoformat(),
                })
                print(f"[Reflex System] {action_desc}")
                
        # --- Threshold Agent Trigger ---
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
        
        for name, val in data.items():
            if name in SENSOR_LIMITS:
                if val > SENSOR_LIMITS[name] * 0.75:
                    state.threshold_alert_event.set()
                    break
        
        state.telemetry_queue.task_done()
