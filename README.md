# 🏭 Industrial Sentinel Digital Twin

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![React](https://img.shields.io/badge/React-18-blue?logo=react)
![FastAPI](https://img.shields.io/badge/FastAPI-0.103-green?logo=fastapi)
![Node.js](https://img.shields.io/badge/Node.js-18+-green?logo=node.js)
![Python](https://img.shields.io/badge/Python-3.9+-yellow?logo=python)
![Three.js](https://img.shields.io/badge/Three.js-3D-black?logo=three.js)

**Industrial Sentinel Digital Twin** is a next-generation, autonomous risk mitigation platform for heavy industry. Moving beyond traditional reactive dashboards, this platform fuses real-time IoT telemetry, computer vision (CCTV) data, and enterprise ERP records to proactively detect and neutralize compound hazards before they escalate into critical incidents.

---

## 🚀 What's New: Latest Updates

In our most recent major update, we have significantly optimized and expanded the platform:

- **🚀 Performance Optimization:** Implemented React lazy loading and Suspense for modules, ensuring a 60-FPS rendering experience for the 3D digital twin without compromising performance.
- **🧹 Asset Cleanup:** Removed redundant 3D assets to reduce the application footprint and speed up initial load times.
- **🧠 Advanced Multi-Agent AI Swarm:** Completely overhauled the Python backend. We have introduced a highly modular architecture featuring a swarm of **6 specialized Autonomous AI Agents** (powered by Google Gemini) working in tandem to monitor, predict, and mitigate risks.
- **🗺️ Enhanced Spatial Awareness:** Updated the 3D coordinate system and simulated CCTV bounding boxes for pin-point accuracy in the `ThreeScene` component.

---

## 🌟 Key Features

* **Proactive Compound Risk Detection:** Single-sensor alarms are obsolete. The AI engine correlates multiple disparate data points (e.g., minor gas leak + active hot work permit + imminent shift change) to flag hidden, compound hazards.
* **Autonomous Intervention:** The multi-agent system can autonomously revoke permits in the enterprise system, trigger hardware lock-outs, and dispatch alerts instantly when safety thresholds are breached.
* **Immersive 3D Digital Twin:** Experience a live, 360-degree spatial visualization of your facility powered by React Three Fiber.
* **Role-Based UX:** Tailored interfaces designed to reduce cognitive load:
  * **Field Workers:** Receive actionable, immediate spatial alerts.
  * **Safety Officers:** Access deep analytics, active permit monitoring, and CCTV feeds.
  * **Executives:** View high-level predictive analytics and ROI metrics.
* **Automated Regulatory Compliance:** Auto-generates immutable audit trails mapped directly to industrial safety standards (e.g., OISD-105).

---

## 🏗️ Architecture

The application is built on a highly scalable, decoupled architecture to ensure the heavy AI inference engine does not bottleneck the client experience.

```mermaid
graph TD;
    Client[Client Dashboard: React + Vite + Three.js] <--> |WebSocket & REST| PythonBackend;
    PythonBackend[AI Inference Engine: Python + FastAPI] <--> |Polls IoT Data| NodeServer;
    NodeServer[Simulation Server: Node.js + Express] <--> |Reads/Writes| MongoDB[(MongoDB)];
    PythonBackend --> |Powered By| Gemini[Google Gemini API];
```

### The 6-Agent AI Swarm
Our Python backend runs an asynchronous swarm of specialized AI agents:
1. **Compound Risk Agent:** Analyzes crossing telemetry points to identify hidden hazards.
2. **Permit Intel Agent:** Cross-references active work permits with environmental conditions.
3. **Emergency Response Agent:** Autonomously triggers evacuations and hardware lockouts during critical failures.
4. **Incident Pattern Agent:** Analyzes historical data to predict future failure points.
5. **Compliance Audit Agent:** Ensures real-time adherence to safety protocols and generates audit logs.
6. **Geospatial Heatmap Agent:** Maps localized risk intensities dynamically onto the 3D model.

---

## 💻 Tech Stack

* **Frontend:** React, Vite, TailwindCSS, React Three Fiber (Three.js)
* **Simulation Backend:** Node.js, Express, MongoDB (Mongoose)
* **AI Backend:** Python, FastAPI, Uvicorn, Google Gemini API
* **Communication:** REST APIs, WebSockets (for 60-FPS real-time telemetry syncing)

---

## 🛠️ Getting Started

### Prerequisites
* Node.js (v18+)
* Python (3.9+)
* MongoDB (Running locally or via Atlas)
* Google Gemini API Key

### 1. Start the Simulation Server (Node.js)
The simulation server acts as the IoT data gateway, simulating high-frequency sensor telemetry and CCTV data.
```bash
cd server
npm install
npm run dev
```
*(Runs on http://localhost:5000)*

### 2. Start the AI Backend (Python)
First, ensure you add your Gemini API Key to `.env` in the `python_backend` folder:
`GEMINI_API_KEY=your_api_key_here`

```bash
cd python_backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
*(Runs on http://localhost:8000)*

### 3. Start the Client Dashboard (React)
```bash
cd client
npm install
npm run dev
```
*(Runs on http://localhost:3000)*

---

## 💡 Usage Scenarios

Once the application is running, open the dashboard at `http://localhost:3000`. 
Use the **Telemetry Control** panel on the left to trigger predefined scenarios and watch the AI agents react:

* **Gas Leak + Hot Work:** Simulates elevated H₂S gas in a zone with an active hot work permit. Watch the AI autonomously revoke the permit to prevent an explosion.
* **Pressure Spike:** Simulates pipeline stress requiring instant evacuation alerts and geospatial heatmap updates.
* **Normal Ops:** Resets all telemetry and permits to a baseline state.


