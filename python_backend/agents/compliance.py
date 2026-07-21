"""
Agent 5 — Quality & Compliance Audit Agent

Continuously monitors safety procedures, inspection records, and statutory
compliance documentation against OISD, DGMS, Factory Act — flagging
deviations before audits and generating corrective action workflows.
"""
import json
from datetime import datetime, timezone
import state
from agents.base_agent import BaseAgent


class ComplianceAuditAgent(BaseAgent):
    name = "ComplianceAuditor"

    def build_prompt(self, telemetry, permits, context):
        return f"""You are the Quality & Compliance Audit Agent for an industrial facility.
Continuously audit operational data against regulatory standards.

Compliance Records: {json.dumps(context['compliance'])}
Maintenance Status: {json.dumps(context['maintenance'])}
Active Permits: {json.dumps(permits)}
Current Telemetry: {json.dumps(telemetry)}

STANDARDS TO CHECK:
- OISD-105 (Work Permit System): Are permits properly managed? Are they active in zones with hazards?
- OISD-144 (Pressure Vessels): Are pressure readings within limits? Is maintenance up to date?
- Factory Act Section 36 (Confined Space): Are confined space entries safe?
- DGMS Circulars (Electrical Safety): Are electrical isolation procedures followed?

For each deviation found:
1. Identify the regulation violated
2. Describe the specific deviation
3. Generate a corrective action workflow
4. Assess the urgency

Return ONLY valid JSON:
{{
  "deviations_found": true/false,
  "deviations": [
    {{
      "regulation": "OISD-XXX",
      "clause": "Section X.X",
      "deviation": "What is wrong",
      "urgency": "HIGH/MEDIUM/LOW",
      "corrective_action": "Step-by-step workflow to fix"
    }}
  ],
  "overall_compliance_score": "85%"
}}
"""

    def fallback_result(self, telemetry, permits, context) -> dict | None:
        deviations = []
        
        for pid, pinfo in permits.items():
            if pinfo.get("status") == "ACTIVE":
                z = pinfo.get("zone")
                readings = telemetry.get(z, {})
                if pinfo.get("type") == "HOT_WORK" and readings.get("h2s_gas", 0) > 15:
                    deviations.append({
                        "regulation": "OISD-105",
                        "clause": "Section 4.2",
                        "deviation": f"Hot work permit {pid} active in {z} with elevated H2S ({readings.get('h2s_gas')} ppm)",
                        "urgency": "HIGH",
                        "corrective_action": "1. Cease hot work immediately. 2. Verify gas levels. 3. Re-issue permit only after gas level < 5 ppm."
                    })
                    
        for z, readings in telemetry.items():
            pres = readings.get("pressure_sensor", 0)
            if pres > 110:
                deviations.append({
                    "regulation": "OISD-144",
                    "clause": "Section 8.1",
                    "deviation": f"Pressure vessel in {z} exceeded safe pressure limit ({pres} kPa)",
                    "urgency": "HIGH",
                    "corrective_action": "1. Open bypass valve. 2. Reduce inlet feed. 3. Perform safety valve inspection."
                })
                
        for maint in context.get("maintenance", []):
            if maint.get("status") == "OVERDUE":
                deviations.append({
                    "regulation": "DGMS Circular",
                    "clause": "Safety Rule 14",
                    "deviation": f"Equipment {maint.get('equipment')} is past due maintenance schedule in {maint.get('zone')}",
                    "urgency": "MEDIUM",
                    "corrective_action": "1. Schedule emergency maintenance window. 2. Restrict non-essential operations in proximity."
                })
                
        if deviations:
            return {
                "deviations_found": True,
                "deviations": deviations,
                "overall_compliance_score": f"{max(40, 100 - len(deviations) * 15)}%"
            }
        return {"deviations_found": False, "overall_compliance_score": "100%"}

    def handle_result(self, result):
        if not result.get("deviations_found"):
            state.add_agent_log("INFO", self.name, f"Audit passed — compliance score: {result.get('overall_compliance_score', '100%')}")
            return

        for dev in result.get("deviations", []):
            log_msg = f"[{dev.get('urgency','?')}] {dev.get('regulation','?')}: {dev.get('deviation','')}"

            if not any(log_msg == a.get("action_taken") for a in state.agent_actions):
                # ─── RAG: Retrieve relevant regulatory clause ───
                rag_citation = ""
                try:
                    from rag.retriever import retrieve
                    query = f"{dev.get('deviation', '')} {dev.get('regulation', '')} {dev.get('corrective_action', '')}"
                    docs = retrieve(query, top_k=1)
                    if docs:
                        top = docs[0]
                        rag_citation = f" | Cited per {top['ref']}: \"{top['text'][:200]}...\""
                except Exception as e:
                    print(f"[{self.name}] RAG retrieval error: {e}")

                action = {
                    "agent": self.name,
                    "zone_id": "Facility-Wide",
                    "coordinates": [0, 0, 0],
                    "risk_level": "WARNING" if dev.get("urgency") != "HIGH" else "CRITICAL",
                    "action_taken": log_msg,
                    "corrective_action": dev.get("corrective_action", ""),
                    "business_impact": {"downtime_saved": "80 Hrs", "roi_usd": "$500K"},
                    "ts": datetime.now(timezone.utc).isoformat(),
                }
                state.agent_actions.append(action)
                state.add_agent_log("AUDIT", self.name, log_msg)
                # Log the RAG citation as a separate entry so it's visible in the UI feed
                if rag_citation:
                    state.add_agent_log("AUDIT", self.name, f"📜 RAG Citation{rag_citation}")
                print(f"[{self.name}] {log_msg}")
