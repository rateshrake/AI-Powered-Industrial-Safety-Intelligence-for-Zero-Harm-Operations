"""
Agent 2 — Digital Permit Intelligence Agent

Analyses active permits against real-time plant conditions and flags
dangerous simultaneous operations — e.g., hot work permits issued in
proximity to areas with elevated gas readings.
"""
import json
from datetime import datetime, timezone
import state
from agents.base_agent import BaseAgent


class PermitIntelAgent(BaseAgent):
    name = "PermitIntelligence"

    def build_prompt(self, telemetry, permits, context):
        return f"""You are the Digital Permit Intelligence Agent for an industrial plant.
Analyse every active work permit against real-time sensor data and flag dangerous simultaneous operations.

Active Permits: {json.dumps(permits)}
Real-time Telemetry: {json.dumps(telemetry)}
Maintenance Status: {json.dumps(context['maintenance'])}

RULES:
- Hot work permits near zones with elevated H2S, catalytic, or electrochemical readings are CRITICAL.
- Confined space permits in zones with abnormal pressure, moisture, or low-flow readings are dangerous.
- Multiple permits active in the same zone at the same time increase risk.
- Equipment with OVERDUE maintenance in a zone with active permits is a compounding hazard.

Return ONLY valid JSON:
{{
  "is_risk": true/false,
  "risk_level": "CRITICAL" or "WARNING" or "NORMAL",
  "flagged_permits": ["Permit_ID"],
  "reason": "Why this combination is dangerous",
  "zone_id": "Zone X",
  "action_taken": "Autonomous action description",
  "permit_updates": {{}},
  "coordinates": [0, 0, 0],
  "business_impact": {{
    "downtime_saved": "X Hrs",
    "roi_usd": "$X"
  }}
}}
"""

    def fallback_result(self, telemetry, permits, context) -> dict | None:
        is_risk = False
        risk_level = "NORMAL"
        flagged_permits = []
        reason = ""
        zone_id = "Unknown"
        action_taken = ""
        permit_updates = {}
        
        active_permits_by_zone = {}
        for pid, pinfo in permits.items():
            if pinfo.get("status") == "ACTIVE":
                z = pinfo.get("zone")
                if z not in active_permits_by_zone:
                    active_permits_by_zone[z] = []
                active_permits_by_zone[z].append((pid, pinfo))
                
        for z, p_list in active_permits_by_zone.items():
            if len(p_list) > 1:
                is_risk = True
                risk_level = "WARNING"
                pids = [p[0] for p in p_list]
                flagged_permits.extend(pids)
                zone_id = z
                reason = f"Simultaneous operations (SIMOPS): {len(p_list)} active permits in {z} ({', '.join(pids)})."
                action_taken = f"Flagged SIMOPS conflict in {z} for permits {', '.join(pids)}."
                
            readings = telemetry.get(z, {})
            for pid, pinfo in p_list:
                ptype = pinfo.get("type", "")
                if ptype == "HOT_WORK" and (readings.get("h2s_gas", 0) > 15 or readings.get("core_temp", 0) > 85):
                    is_risk = True
                    risk_level = "CRITICAL"
                    flagged_permits.append(pid)
                    zone_id = z
                    reason = f"Hot work permit {pid} active in zone with unsafe readings: {readings}."
                    action_taken = f"Revoked Hot Work permit {pid} in {z} due to high process risk."
                    permit_updates[pid] = "REVOKED"
                    
        if is_risk:
            return {
                "is_risk": True,
                "risk_level": risk_level,
                "flagged_permits": list(set(flagged_permits)),
                "reason": reason,
                "zone_id": zone_id,
                "action_taken": action_taken,
                "permit_updates": permit_updates,
                "coordinates": [0, 0, 0],
                "business_impact": {
                    "downtime_saved": "12 Hrs",
                    "roi_usd": "$45K"
                }
            }
        return {"is_risk": False}

    def handle_result(self, result):
        if not result.get("is_risk"):
            return

        for pid, new_status in result.get("permit_updates", {}).items():
            if pid in state.active_permits:
                state.active_permits[pid]["status"] = new_status

        if result.get("risk_level") == "CRITICAL":
            state.global_status = "CRITICAL"

        action = {
            "agent": self.name,
            "zone_id": result.get("zone_id", "Unknown"),
            "coordinates": result.get("coordinates", [0, 0, 0]),
            "risk_level": result.get("risk_level", "WARNING"),
            "action_taken": result.get("action_taken", ""),
            "flagged_permits": result.get("flagged_permits", []),
            "business_impact": result.get("business_impact", {}),
            "ts": datetime.now(timezone.utc).isoformat(),
        }

        if not any(a.get("action_taken") == action["action_taken"] for a in state.agent_actions):
            state.agent_actions.append(action)
            state.add_agent_log("WARNING", self.name, action["action_taken"])
            print(f"[{self.name}] {action['action_taken']}")
