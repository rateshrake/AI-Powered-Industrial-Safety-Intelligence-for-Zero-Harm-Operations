"""
Agent 1 — Compound Risk Detection Engine

Multi-signal correlation: gas readings × active permits × maintenance status
× shift changeover patterns.  Identifies dangerous *combinations* hours
before they become critical (e.g., confined space entry during abnormal
process conditions).
"""
import json
from datetime import datetime, timezone
import state
from agents.base_agent import BaseAgent


class CompoundRiskAgent(BaseAgent):
    name = "CompoundRiskDetector"

    def build_prompt(self, telemetry, permits, context):
        return f"""You are the Compound Risk Detection Engine for an industrial plant.
Your job is to correlate MULTIPLE data sources simultaneously and detect dangerous COMBINATIONS that no single sensor would flag alone.

Data sources:
1. Real-time sensor telemetry: {json.dumps(telemetry)}
2. Active work permits: {json.dumps(permits)}
3. Equipment maintenance status: {json.dumps(context['maintenance'])}
4. Current shift roster: {json.dumps(context['shifts'])}

ANALYSIS RULES:
- Cross-reference gas readings with active permits in the same zone.
- Check if overdue maintenance equipment is in a zone with active hot work.
- Detect confined space entry during abnormal process conditions.
- Flag shift changeover gaps where handover might miss an emerging hazard.

Return ONLY valid JSON (no markdown fences):
{{
  "is_risk": true/false,
  "risk_level": "CRITICAL" or "WARNING" or "NORMAL",
  "compound_factors": ["factor1", "factor2"],
  "zone_id": "Zone X",
  "action_taken": "Describe the autonomous compound-risk action",
  "permit_updates": {{}},
  "coordinates": [-30, 10, 20],
  "business_impact": {{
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
        is_risk = False
        risk_level = "NORMAL"
        compound_factors = []
        zone_id = "Unknown"
        action_taken = ""
        permit_updates = {}
        
        active_permits = {k: v for k, v in permits.items() if v.get("status") == "ACTIVE"}
        
        for pid, pinfo in active_permits.items():
            z = pinfo.get("zone")
            ptype = pinfo.get("type", "")
            readings = telemetry.get(z, {})
            
            # 1. Confined space + elevated gas or abnormal conditions
            if ptype == "CONFINED_SPACE":
                h2s = readings.get("h2s_gas", 0.0)
                if h2s > 15:
                    is_risk = True
                    risk_level = "CRITICAL"
                    compound_factors.extend([f"Active confined space permit {pid}", f"Elevated H2S gas ({h2s} ppm) in {z}"])
                    zone_id = z
                    action_taken = f"Revoked confined space permit {pid} in {z} due to toxic gas accumulation risk."
                    permit_updates[pid] = "REVOKED"
                    
            # 2. Hot work + elevated gas
            if ptype == "HOT_WORK":
                h2s = readings.get("h2s_gas", 0.0)
                cat = readings.get("catalytic_sensor", 0.0)
                if h2s > 10 or cat > 10:
                    is_risk = True
                    risk_level = "CRITICAL"
                    compound_factors.extend([f"Active hot work permit {pid}", f"Elevated flammable/toxic gas in {z}"])
                    zone_id = z
                    action_taken = f"Suspended hot work permit {pid} in {z} due to high flammable/toxic gas levels."
                    permit_updates[pid] = "REVOKED"
                    
            # 3. Hot work + overdue maintenance
            for maint in context.get("maintenance", []):
                if maint.get("zone") == z and maint.get("status") == "OVERDUE":
                    is_risk = True
                    risk_level = "WARNING" if risk_level != "CRITICAL" else "CRITICAL"
                    compound_factors.extend([f"Active permit {pid}", f"Overdue maintenance on {maint.get('equipment')}"])
                    zone_id = z
                    action_taken = f"Issued warning for active operations in {z} near overdue maintenance equipment: {maint.get('equipment')}."
                    
        # 4. Shift changeover pattern checks
        current_time = datetime.now(timezone.utc)
        for shift in context.get("shifts", []):
            try:
                end_hour, end_min = map(int, shift.get("end", "00:00").split(":"))
                now_hour, now_min = current_time.hour, current_time.minute
                diff = (end_hour * 60 + end_min) - (now_hour * 60 + now_min)
                
                # If within 45 minutes before or 15 mins after shift end (handover period)
                if -15 <= diff <= 45:
                    z = shift.get("zone")
                    active_in_zone = [pid for pid, p in active_permits.items() if p.get("zone") == z]
                    if active_in_zone:
                        is_risk = True
                        risk_level = "WARNING" if risk_level != "CRITICAL" else "CRITICAL"
                        compound_factors.extend([f"Shift handover gap ({shift.get('shift')} shift)", f"Active operations: {', '.join(active_in_zone)}"])
                        zone_id = z if zone_id == "Unknown" else zone_id
                        action_taken = f"Issued WARNING: Heightened risk in {z} due to active permits during {shift.get('crew')} shift changeover."
            except Exception:
                pass

        if is_risk:
            return {
                "is_risk": True,
                "risk_level": risk_level,
                "compound_factors": list(set(compound_factors)),
                "zone_id": zone_id,
                "action_taken": action_taken,
                "permit_updates": permit_updates,
                "coordinates": ZONE_COORDINATES.get(zone_id, [0, 0, 0]),
                "business_impact": {
                    "downtime_saved": "24 Hrs",
                    "roi_usd": "$80K"
                }
            }
        return {"is_risk": False}

    def handle_result(self, result):
        if not result.get("is_risk"):
            return

        state.global_status = result.get("risk_level", "CRITICAL")

        # Apply permit changes
        for pid, new_status in result.get("permit_updates", {}).items():
            if pid in state.active_permits:
                state.active_permits[pid]["status"] = new_status

        action = {
            "agent": self.name,
            "zone_id": result.get("zone_id", "Unknown"),
            "coordinates": result.get("coordinates", [0, 0, 0]),
            "risk_level": result.get("risk_level", "CRITICAL"),
            "action_taken": result.get("action_taken", ""),
            "compound_factors": result.get("compound_factors", []),
            "business_impact": result.get("business_impact", {}),
            "ts": datetime.now(timezone.utc).isoformat(),
        }

        if not any(a.get("action_taken") == action["action_taken"] for a in state.agent_actions):
            state.agent_actions.append(action)
            state.add_agent_log("CRITICAL", self.name, action["action_taken"])
            print(f"[{self.name}] {action['action_taken']}")
