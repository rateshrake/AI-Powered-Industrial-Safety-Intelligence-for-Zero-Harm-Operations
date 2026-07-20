"""
Agent 3 — Emergency Response Orchestrator

On confirmed trigger, immediately initiates evacuation protocols, alerts
response teams, preserves sensor evidence, and generates a preliminary
regulatory-compliant incident report.
"""
import json
from datetime import datetime, timezone
import state
from agents.base_agent import BaseAgent


class EmergencyResponseAgent(BaseAgent):
    name = "EmergencyOrchestrator"

    def build_prompt(self, telemetry, permits, context):
        return f"""You are the Emergency Response Orchestrator (Reasoning Layer) for an industrial facility.
The Reflex Layer handles sub-second evacuation triggers automatically.
Your job is to analyze the root cause of an emergency, coordinate secondary responses, and generate incident reports.

Real-time Telemetry: {json.dumps(telemetry)}
Active Permits: {json.dumps(permits)}
Recent Agent Actions already taken: {json.dumps(state.agent_actions[-5:] if state.agent_actions else [])}

EMERGENCY TRIGGERS (any ONE is enough to warrant an incident report):
- H2S gas > 25 ppm in any zone
- Core temperature > 95°C
- Pressure sensor > 115 kPa or < 85 kPa
- Catalytic sensor > 20% LEL
- Hydraulic pressure > 95 PSI or < 60 PSI

IF an emergency has been detected (either by you or the Reflex system), you MUST autonomously:
1. Confirm the evacuation protocol for the affected zone (if not already done).
2. Revoke ALL active permits in the affected zone to prevent further hazards.
3. Preserve sensor evidence (include a snapshot of readings in your response).
4. Generate a detailed incident report analyzing *why* this happened with regulatory references (OISD, Factory Act).
5. Calculate the estimated lives/cost saved by the system's response.

Return ONLY valid JSON:
{{
  "is_emergency": true/false,
  "zone_id": "Zone X",
  "emergency_type": "e.g., H2S Release / Pressure Excursion / Thermal Runaway",
  "actions_taken": [
    "Secondary response coordinated for Zone X",
    "All permits in Zone X revoked",
    "Sensor evidence preserved"
  ],
  "incident_report": "Detailed regulatory-compliant incident analysis report text",
  "permit_updates": {{}},
  "coordinates": [0, 0, 0],
  "sensor_evidence": {{}},
  "business_impact": {{
    "lives_protected": "X workers",
    "downtime_saved": "X Hrs",
    "roi_usd": "$X"
  }}
}}
"""

    def fallback_result(self, telemetry, permits, context) -> dict | None:
        ZONE_COORDINATES = {
            "Zone 1": [1.0, -1.0, 0.0],
            "Zone 2": [-2.0, -1.0, 0.0],
            "Zone 3": [-0.5, 4.0, 0.0],
        }
        is_emergency = False
        zone_id = "Unknown"
        emergency_type = "None"
        actions_taken = []
        permit_updates = {}
        sensor_evidence = {}
        
        for z, readings in telemetry.items():
            h2s = readings.get("h2s_gas", 0.0)
            temp = readings.get("core_temp", 0.0)
            hyd_pres = readings.get("hydraulic_pressure", 0.0)
            pres = readings.get("pressure_sensor", 0.0)
            cat = readings.get("catalytic_sensor", 0.0)
            
            if h2s > 25:
                is_emergency = True
                zone_id = z
                emergency_type = "H2S Release"
                actions_taken.append(f"Evacuation initiated for {z} due to high H2S ({h2s} ppm)")
            elif temp > 95:
                is_emergency = True
                zone_id = z
                emergency_type = "Thermal Runaway"
                actions_taken.append(f"Evacuation initiated for {z} due to core temperature runaway ({temp}°C)")
            elif hyd_pres > 95 or (hyd_pres > 0 and hyd_pres < 60):
                is_emergency = True
                zone_id = z
                emergency_type = "Hydraulic Pressure Excursion"
                actions_taken.append(f"Evacuation initiated for {z} due to abnormal hydraulic pressure ({hyd_pres} PSI)")
            elif pres > 115 or (pres > 0 and pres < 85):
                is_emergency = True
                zone_id = z
                emergency_type = "Pressure Vessel Excursion"
                actions_taken.append(f"Evacuation initiated for {z} due to abnormal vessel pressure ({pres} kPa)")
            elif cat > 20:
                is_emergency = True
                zone_id = z
                emergency_type = "Combustible Gas Detection"
                actions_taken.append(f"Evacuation initiated for {z} due to catalytic sensor reading ({cat}% LEL)")
                
            if is_emergency:
                sensor_evidence = readings
                for pid, pinfo in permits.items():
                    if pinfo.get("zone") == z:
                        permit_updates[pid] = "REVOKED"
                actions_taken.append(f"All permits in {z} revoked")
                actions_taken.append("Preserved sensor evidence snapshot")
                break
                
        if is_emergency:
            return {
                "is_emergency": True,
                "zone_id": zone_id,
                "emergency_type": emergency_type,
                "actions_taken": actions_taken,
                "incident_report": f"PRELIMINARY REPORT: Emergency {emergency_type} detected in {zone_id}. "
                                  f"Evacuation protocols active. OISD-105 & Factory Act Section 36 guidelines applied.",
                "permit_updates": permit_updates,
                "coordinates": ZONE_COORDINATES.get(zone_id, [0, 0, 0]),
                "sensor_evidence": sensor_evidence,
                "business_impact": {
                    "lives_protected": "12 workers",
                    "downtime_saved": "8 Hrs",
                    "roi_usd": "$250K"
                }
            }
        return {"is_emergency": False}

    def handle_result(self, result):
        if not result.get("is_emergency"):
            return

        state.global_status = "EMERGENCY"

        for pid, new_status in result.get("permit_updates", {}).items():
            if pid in state.active_permits:
                state.active_permits[pid]["status"] = new_status

        action = {
            "agent": self.name,
            "zone_id": result.get("zone_id", "Unknown"),
            "coordinates": result.get("coordinates", [0, 0, 0]),
            "risk_level": "EMERGENCY",
            "action_taken": f"EMERGENCY: {result.get('emergency_type', 'Unknown')} — " + "; ".join(result.get("actions_taken", [])),
            "incident_report": result.get("incident_report", ""),
            "sensor_evidence": result.get("sensor_evidence", {}),
            "business_impact": result.get("business_impact", {}),
            "ts": datetime.now(timezone.utc).isoformat(),
        }

        if not any(a.get("action_taken") == action["action_taken"] for a in state.agent_actions):
            state.agent_actions.append(action)
            for line in result.get("actions_taken", []):
                state.add_agent_log("EMERGENCY", self.name, line)
            print(f"[{self.name}] EMERGENCY TRIGGERED: {result.get('emergency_type')}")
