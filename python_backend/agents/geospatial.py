"""
Agent 6 — Geospatial Safety Heatmap

Generates a real-time geospatial risk overlay for the plant layout by
integrating sensor readings, active permit overlaps, and hazardous area
classifications — giving safety officers full situational awareness.
"""
import json
import os
from datetime import datetime, timezone
import state
from agents.base_agent import BaseAgent

# Load coordinates from the JSON file located at the workspace root
base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
coords_path = os.path.join(base_dir, "sesor_cctv coordinates.json")

ZONE_COORDINATES = {
    "Zone 1": [1, -1, 0],
    "Zone 2": [-2, -1, 0],
    "Zone 3": [-0.5, 4, 0],
}

try:
    with open(coords_path, "r") as f:
        coords_data = json.load(f)
        for item in coords_data:
            if item.get("id") == "sensor1":
                ZONE_COORDINATES["Zone 1"] = item.get("position")
            elif item.get("id") == "sensor2":
                ZONE_COORDINATES["Zone 2"] = item.get("position")
            elif item.get("id") == "sensor3":
                ZONE_COORDINATES["Zone 3"] = item.get("position")
except Exception as e:
    print(f"Failed to load sensor coordinates from {coords_path}: {e}")


class GeospatialHeatmapAgent(BaseAgent):
    name = "GeospatialHeatmap"

    def build_prompt(self, telemetry, permits, context):
        return f"""You are the Geospatial Safety Heatmap Agent.
Evaluate each zone's risk level based on ALL available data and assign a risk score.

Real-time Telemetry: {json.dumps(telemetry)}
Active Permits: {json.dumps(permits)}
Maintenance Status: {json.dumps(context['maintenance'])}

For EACH zone (Zone 1, Zone 2, Zone 3), calculate:
1. A risk_score from 0 (safe) to 100 (extreme danger).
2. A risk_level: "SAFE" (0-30), "CAUTION" (31-60), "WARNING" (61-80), "DANGER" (81-100).
3. The primary contributing factors.

CRITICAL HAZARD PROPAGATION RULE:
If any zone has a WARNING or DANGER risk (e.g., fire, gas leak, pressure spike), the danger MUST propagate to neighboring zones! If Zone 1 is DANGER, then Zone 2 MUST also be marked as WARNING or DANGER due to the spatial effect, and its 'factors' should explain the propagation (e.g., "Hazard spreading from Zone 1"). All 3 zones should be independently assessed but interconnected by proximity.

Return ONLY valid JSON:
{{
  "zones": [
    {{
      "zone_id": "Zone 1",
      "risk_score": 75,
      "risk_level": "WARNING",
      "factors": ["H2S elevated", "Hot work permit active"],
      "color": "#ffaa00"
    }},
    {{
      "zone_id": "Zone 2",
      "risk_score": 30,
      "risk_level": "SAFE",
      "factors": ["All readings nominal"],
      "color": "#44ff44"
    }},
    {{
      "zone_id": "Zone 3",
      "risk_score": 45,
      "risk_level": "CAUTION",
      "factors": ["Vibration slightly above normal"],
      "color": "#ffff00"
    }}
  ]
}}
"""

    def fallback_result(self, telemetry, permits, context) -> dict | None:
        zones_data = []
        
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
        
        HAZARD_CLASSES = {
            "Zone 1": {"class": "Class I Div 1", "multiplier": 1.5},
            "Zone 2": {"class": "Class I Div 2", "multiplier": 1.2},
            "Zone 3": {"class": "Unclassified", "multiplier": 1.0},
        }

        # Determine active crews in zones
        crews_in_zone = {}
        for shift in context.get("shifts", []):
            z = shift.get("zone")
            crew = shift.get("crew")
            if z and crew:
                if z not in crews_in_zone:
                    crews_in_zone[z] = []
                crews_in_zone[z].append(crew)

        for z in ["Zone 1", "Zone 2", "Zone 3"]:
            readings = telemetry.get(z, {})
            factors = []
            risk_score = 10
            
            for name, val in readings.items():
                limit = SENSOR_LIMITS.get(name)
                if limit:
                    if val > limit:
                        risk_score += 40
                        factors.append(f"{name} critical ({val})")
                    elif val > limit * 0.75:
                        risk_score += 20
                        factors.append(f"{name} elevated ({val})")
                        
            p_count = sum(1 for p in permits.values() if p.get("zone") == z and p.get("status") == "ACTIVE")
            if p_count > 0:
                risk_score += 15 * p_count
                factors.append(f"{p_count} active permit(s)")

            h_class = HAZARD_CLASSES.get(z, {"class": "Unclassified", "multiplier": 1.0})
            risk_score = risk_score * h_class["multiplier"]
            
            if risk_score >= 30 and z in crews_in_zone:
                factors.append(f"Personnel exposed: {', '.join(crews_in_zone[z])}")
            
            factors.append(f"Area: {h_class['class']}")
                
            risk_score = min(100, max(0, risk_score))
            
            if risk_score >= 80:
                level = "DANGER"
                color = "#ff4444"
            elif risk_score >= 60:
                level = "WARNING"
                color = "#ffaa00"
            elif risk_score >= 30:
                level = "CAUTION"
                color = "#ffff00"
            else:
                level = "SAFE"
                color = "#44ff44"
                factors = ["All readings nominal"]
                
            zones_data.append({
                "zone_id": z,
                "risk_score": risk_score,
                "risk_level": level,
                "factors": factors,
                "color": color
            })
            
        return {"zones": zones_data}

    def handle_result(self, result):
        zones = result.get("zones", [])
        if not zones:
            return

        # Rebuild heatmap_zones with coordinates
        state.heatmap_zones.clear()
        for zone in zones:
            zone_id = zone.get("zone_id", "Unknown")
            coords = ZONE_COORDINATES.get(zone_id, [0, 0, 0])
            state.heatmap_zones.append({
                "zone_id": zone_id,
                "coordinates": coords,
                "risk_score": zone.get("risk_score", 0),
                "risk_level": zone.get("risk_level", "SAFE"),
                "factors": zone.get("factors", []),
                "color": zone.get("color", "#44ff44"),
            })

        # Log if any zone is CRITICAL
        critical_zones = [z for z in zones if z.get("risk_level") == "CRITICAL"]
        for cz in critical_zones:
            state.add_agent_log("CRITICAL", self.name,
                f"{cz['zone_id']} risk score {cz.get('risk_score', '?')}/100 — {', '.join(cz.get('factors', []))}")
