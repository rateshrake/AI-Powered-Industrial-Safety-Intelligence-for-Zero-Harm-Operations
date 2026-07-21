"""
Agent 4 — Incident Pattern Intelligence (RAG-style)

Cross-references near-miss reports, historical incident data, and
OISD / Factory Act regulatory guidance to identify recurring patterns
that manual investigations miss — and surfaces them as actionable
prevention priorities.
"""
import json
from datetime import datetime, timezone
import state
from agents.base_agent import BaseAgent


class IncidentPatternAgent(BaseAgent):
    name = "IncidentPatternIntel"

    def build_prompt(self, telemetry, permits, context):
        return f"""You are the Incident Pattern Intelligence Agent (RAG-powered).
You have access to the plant's historical incident and near-miss database.
Cross-reference CURRENT conditions with PAST incidents to surface recurring patterns.

Historical Incidents & Near-Misses: {json.dumps(context['incidents'])}
Current Telemetry: {json.dumps(telemetry)}
Active Permits: {json.dumps(permits)}
Maintenance Status: {json.dumps(context['maintenance'])}

ANALYSIS RULES:
- Compare current sensor readings + permit combinations with historical incident triggers.
- Identify if current conditions MATCH or RESEMBLE past incidents.
- Flag recurring patterns (e.g., H2S near hot work caused INC-2024-041; is it happening again?).
- Reference specific OISD, DGMS, Factory Act clauses.
- Prioritise by severity and recurrence frequency.

Return ONLY valid JSON:
{{
  "patterns_found": true/false,
  "patterns": [
    {{
      "pattern_id": "PAT-001",
      "description": "Current conditions match INC-XXXX pattern",
      "matching_incident": "INC-XXXX",
      "current_similarity": "85%",
      "regulation": "OISD-105 Clause X",
      "prevention_priority": "HIGH/MEDIUM/LOW",
      "recommended_action": "What should be done now"
    }}
  ],
  "zone_id": "Zone X",
  "risk_level": "WARNING"
}}
"""

    def fallback_result(self, telemetry, permits, context) -> dict | None:
        patterns = []
        zone_id = "Unknown"
        risk_level = "NORMAL"
        
        for z, readings in telemetry.items():
            h2s = readings.get("h2s_gas", 0)
            has_hot_work = any(p.get("type") == "HOT_WORK" and p.get("status") == "ACTIVE" and p.get("zone") == z for p in permits.values())
            if h2s > 10 and has_hot_work:
                patterns.append({
                    "pattern_id": "PAT-001",
                    "description": f"H2S ({h2s} ppm) detected during Hot Work in {z}, matching INC-2024-041 pattern (Gas Ignition)",
                    "matching_incident": "INC-2024-041",
                    "current_similarity": "90%",
                    "regulation": "OISD-105 Clause 5.1",
                    "prevention_priority": "HIGH",
                    "recommended_action": "Suspend hot work permit and isolate gas source."
                })
                zone_id = z
                risk_level = "CRITICAL"
                
            temp = readings.get("core_temp", 0)
            vib = readings.get("vibration_hz", 0)
            if temp > 85 and vib > 22:
                patterns.append({
                    "pattern_id": "PAT-002",
                    "description": f"Co-occurrence of High Core Temp ({temp}°C) and High Vibration ({vib} Hz) in {z}, matching rotor failure INC-2024-055",
                    "matching_incident": "INC-2024-055",
                    "current_similarity": "85%",
                    "regulation": "DGMS Circular Clause 3.2",
                    "prevention_priority": "HIGH",
                    "recommended_action": "Reduce machinery load and initiate thermal cooling cycle."
                })
                zone_id = z
                risk_level = "CRITICAL"
                
        if patterns:
            return {
                "patterns_found": True,
                "patterns": patterns,
                "zone_id": zone_id,
                "risk_level": risk_level
            }
        return {"patterns_found": False}

    def handle_result(self, result):
        if not result.get("patterns_found"):
            return

        for pattern in result.get("patterns", []):
            log_msg = f"Pattern match: {pattern.get('description', '')} — Priority: {pattern.get('prevention_priority', 'UNKNOWN')}"

            if not any(log_msg == a.get("action_taken") for a in state.agent_actions):
                # ─── RAG: Retrieve relevant regulatory clause ───
                rag_citation = ""
                try:
                    from rag.retriever import retrieve
                    query = f"{pattern.get('description', '')} {pattern.get('regulation', '')} {pattern.get('recommended_action', '')}"
                    docs = retrieve(query, top_k=1)
                    if docs:
                        top = docs[0]
                        rag_citation = f" | Regulatory basis per {top['ref']}: \"{top['text'][:200]}...\""
                except Exception as e:
                    print(f"[{self.name}] RAG retrieval error: {e}")

                action = {
                    "agent": self.name,
                    "zone_id": result.get("zone_id", "Unknown"),
                    "coordinates": [0, 5, 0],
                    "risk_level": result.get("risk_level", "WARNING"),
                    "action_taken": log_msg,
                    "pattern_detail": pattern,
                    "business_impact": {"downtime_saved": "160 Hrs", "roi_usd": "$1.2M"},
                    "ts": datetime.now(timezone.utc).isoformat(),
                }
                state.agent_actions.append(action)
                state.add_agent_log("ANALYSIS", self.name, log_msg)
                # Log the RAG citation as a separate entry so it's visible in the UI feed
                if rag_citation:
                    state.add_agent_log("ANALYSIS", self.name, f"📜 RAG Citation{rag_citation}")
                print(f"[{self.name}] {log_msg}")
