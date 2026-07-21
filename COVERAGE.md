# Industrial Sentinel — Hackathon Coverage Mapping

This document maps each hackathon evaluation criterion to what was built, where it lives in code, and what trade-offs were made.

> **DISCLAIMER**: Regulatory text in the RAG corpus is *illustrative and modeled on* the structure of OISD-105, OISD-144, Factory Act 1948, and DGMS Circulars for demonstration purposes.

---

## Architecture Overview

| Tier | Technology | Role |
|------|-----------|------|
| **Simulation Server** | Node.js / Express | Generates realistic 13-sensor + 2-ops-signal telemetry per zone |
| **AI Backend** | Python / FastAPI | 6 Gemini-powered agents + 1 rule-based baseline, RAG retriever, WebSocket gateway |
| **Frontend** | React / Three.js (R3F) | 3D digital twin, analytics dashboard, alerts feed, CCTV view, evaluation tab |

---

## Feature Coverage Matrix

| # | Requirement | Status | Implementation Location | Notes |
|---|-----------|--------|------------------------|-------|
| 1 | **Multi-Agent AI System** | ✅ Done | `python_backend/agents/` — 6 agents: CompoundRisk, PermitIntel, Emergency, IncidentPattern, ComplianceAudit, GeospatialHeatmap | Each inherits `BaseAgent`, uses Gemini 1.5 Flash with deterministic fallback |
| 2 | **Real-Time Sensor Simulation** | ✅ Done | `server/server.js` — 13 sensor types + mean-reverting random walk | Runs at 1s tick, H2S/temp/pressure/vibration/flow/moisture/humidity |
| 3 | **Maintenance Status Signal** | ✅ Phase 1 | `server/server.js` lines ~86-98 (zoneOpsState) | Sticky state: normal / scheduled / active_maintenance |
| 4 | **Shift Changeover Signal** | ✅ Phase 1 | `server/server.js` isShiftChangeover() | 2-min window per 3-min cycle, zone-staggered |
| 5 | **Compound Risk Detection** | ✅ Phase 2 | `python_backend/agents/compound_risk.py` | 6 cross-correlation rules, natural-language justification |
| 6 | **Single-Sensor Baseline** | ✅ Phase 2 | `python_backend/agents/baseline.py` | Rule-based strawman for comparison |
| 7 | **RAG Regulatory Retrieval** | ✅ Phase 3 | `python_backend/rag/` — 8-clause corpus + TF-IDF retriever | Cited in Compliance and Incident Pattern agent logs |
| 8 | **Evaluation Harness** | ✅ Phase 4 | `python_backend/eval_harness.py` — 20 scenarios | Precision/recall/FNR/lead-time for compound vs baseline |
| 9 | **3D Digital Twin** | ✅ Existing | `client/src/components/ThreeScene.jsx` + `FactoryModel.jsx` | React Three Fiber with GLB model |
| 10 | **Risk Heatmap Overlay** | ✅ Existing | `python_backend/agents/geospatial.py` | Color-coded zone risk scores streamed via WebSocket |
| 11 | **Permit Intelligence** | ✅ Existing | `python_backend/agents/permit_intel.py` | Auto-revokes conflicting permits (hot work + gas) |
| 12 | **Emergency Response** | ✅ Existing | `python_backend/agents/emergency.py` | Autonomous evacuation, incident report generation |
| 13 | **Compliance Audit** | ✅ Enhanced | `python_backend/agents/compliance.py` | Now with RAG citations from regulatory corpus |
| 14 | **Incident Pattern** | ✅ Enhanced | `python_backend/agents/incident_pattern.py` | Now with RAG citations from regulatory corpus |
| 15 | **Analytics Dashboard** | ✅ Existing | `client/src/components/AnalyticsPage.jsx` | Risk trends, agent activity, business impact metrics |
| 16 | **Role-Based Access** | ✅ Existing | `App.jsx` getTabsForRole() | Safety Officer / Executive / Field Worker views |
| 17 | **Scenario Simulation** | ✅ Enhanced | `App.jsx` + `main.py` + `server.js` | 5 demo scenarios: gas leak, pressure, overheating, maintenance+gas, shift+pressure |
| 18 | **Evaluation UI** | ✅ Phase 4 | `client/src/components/EvalPage.jsx` | Per-scenario results + metrics comparison table |

---

## Evaluation Metrics (Phase 4)

> Run via `POST /run_eval` or the "Evaluation" tab in the UI.

| Metric | Compound Risk Agent | Single-Sensor Baseline |
|--------|-------------------|----------------------|
| **Precision** | *Run eval to see* | *Run eval to see* |
| **Recall** | *Run eval to see* | *Run eval to see* |
| **False Negative Rate** | *Run eval to see* | *Run eval to see* |
| **Avg Lead Time** | *Run eval to see* | *Run eval to see* |

> ⚠ N=20 scenarios. Not statistically rigorous — hackathon-scale validation only.

---

## Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Fallback-first agents** | Every agent has a deterministic `fallback_result()` so the system works without Gemini API connectivity |
| **TF-IDF over embeddings API** | Zero latency, no API key requirement, sufficient for 8-clause corpus |
| **In-memory state** | No database dependency — entire system runs locally with `node server.js` + `uvicorn main:app` + `npm run dev` |
| **Illustrative regulatory text** | Real OISD/Factory Act text is copyrighted; we wrote our own clauses modeled on the structure |
| **20-scenario eval** | Small N, but covers the key compound risk patterns and provides honest comparison metrics |

---

## How to Run

```bash
# Terminal 1 — Simulation Server
cd server && npm start

# Terminal 2 — AI Backend
cd python_backend && pip install -r requirements.txt && uvicorn main:app --host 0.0.0.0 --port 8000

# Terminal 3 — Frontend
cd client && npm run dev
```

Open `http://localhost:3000` to access the application dashboard.
