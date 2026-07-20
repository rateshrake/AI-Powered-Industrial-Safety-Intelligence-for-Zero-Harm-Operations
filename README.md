# Industrial Sentinel Digital Twin

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![React](https://img.shields.io/badge/React-18-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.103-green)
![Node.js](https://img.shields.io/badge/Node.js-18+-green)

**Industrial Sentinel Digital Twin** is an autonomous, multi-agent AI risk mitigation platform for heavy industry. It moves beyond traditional reactive dashboards by fusing real-time IoT telemetry, computer vision (CCTV), and enterprise ERP data to proactively detect and neutralize compound hazards before they escalate.

## 🌟 Key Features

- **Proactive Compound Risk Detection:** Correlates multiple data points (e.g., a minor gas leak + an active hot work permit + an impending shift change) to flag hazards that single-sensor systems miss.
- **Autonomous Intervention:** The multi-agent AI engine can autonomously revoke permits in the enterprise system and trigger hardware lock-outs instantly when a critical compound threshold is breached.
- **3D Digital Twin Interface:** Live, 360-degree spatial visualization of the facility using React Three Fiber, providing instant situational awareness.
- **Role-Based UX:** Tailored interfaces designed to reduce cognitive load. Field workers see actionable alerts, while executives get high-level predictive analytics and ROI metrics.
- **Automated Regulatory Compliance:** Auto-generates immutable audit trails mapped directly to safety standards (e.g., OISD-105) after an incident is mitigated.

## 🏗️ Architecture

The application is built on a highly scalable, decoupled architecture to ensure the heavy AI inference engine does not bottleneck the client experience.

1. **Client (React + Vite):** A responsive, 60-FPS dashboard rendering 3D assets and dynamic analytics.
2. **Simulation Server (Node.js + Express):** Acts as the IoT data gateway, simulating high-frequency sensor telemetry and CCTV data, stored in MongoDB.
3. **AI Inference Engine (Python + FastAPI):** A stateless backend running a swarm of 6 autonomous AI agents (powered by Google Gemini) that evaluate the telemetry and broadcast state changes via WebSockets.

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- Python (3.9+)
- MongoDB (Running locally or via Atlas)
- Google Gemini API Key

### 1. Start the Simulation Server (Node.js)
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

## 💡 Usage Scenarios

Once the application is running, open the dashboard at `http://localhost:3000`. 
Use the **Telemetry Control** panel on the left to trigger predefined scenarios:
- **Gas Leak:** Simulates elevated H2S gas in a zone with an active hot work permit, triggering autonomous permit revocation.
- **Pressure Spike:** Simulates pipeline stress requiring evacuation alerts.
- **Normal Ops:** Resets all telemetry and permits to a normal state.

Toggle roles (Executive, Safety Officer, Field Worker) in the top navigation bar to experience the tailored UX.

## 🛡️ License

This project is licensed under the MIT License - see the LICENSE file for details.
