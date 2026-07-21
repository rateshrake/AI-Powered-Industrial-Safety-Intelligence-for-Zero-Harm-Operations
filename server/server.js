require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('MongoDB connected');
  initSensors();
})
.catch(err => console.error('MongoDB connection error:', err));

// Schema for sensor reading
const sensorSchema = new mongoose.Schema({
  originalId: { type: String, required: true }, // The 3D model ID
  name: { type: String, required: true },       // The mapped name (e.g., core_temp)
  value: { type: Number, required: true },
  zone: { type: String, required: true },
  min: { type: Number, required: true },
  max: { type: Number, required: true },
  step: { type: Number, required: true },
  nominal: { type: Number, required: false }
}, { timestamps: true });

const Sensor = mongoose.model('Sensor', sensorSchema);

// ─── Parse 3D Coordinates and Setup Zones ───
const coordsPath = path.join(__dirname, '../client/src/components/coordinates.json');
let coordsData = [];
try {
  coordsData = JSON.parse(fs.readFileSync(coordsPath, 'utf8'));
} catch (e) {
  console.error("Failed to read coordinates.json:", e);
}

// Extract zones
const zones = {};
coordsData.forEach(item => {
  const lowerId = item.id.toLowerCase();
  if (lowerId.includes('zone')) {
    const match = lowerId.match(/zone (\d+)/i);
    if (match) {
      const zNum = match[1];
      const zName = `Zone ${zNum}`;
      if (!zones[zName]) zones[zName] = {};
      
      if (lowerId.includes('start')) {
        zones[zName].start = item.position;
      } else if (lowerId.includes('end')) {
        zones[zName].end = item.position;
      }
    }
  }
});

// Calculate bounding boxes
for (const [zName, zObj] of Object.entries(zones)) {
  if (zObj.start && zObj.end) {
    zObj.minX = Math.min(zObj.start[0], zObj.end[0]);
    zObj.maxX = Math.max(zObj.start[0], zObj.end[0]);
    zObj.minZ = Math.min(zObj.start[2], zObj.end[2]);
    zObj.maxZ = Math.max(zObj.start[2], zObj.end[2]);
  }
}

// Map sensors to variable names that Python AI expects
const SENSOR_TYPE_MAP = {
  'electrochemical': { name: 'h2s_gas', min: 0, max: 18, step: 0.5, nominal: 2 },
  'catalytic': { name: 'flow_sensor', min: 100, max: 150, step: 2.0, nominal: 110 },
  'infrared': { name: 'ir_sensor', min: 25, max: 45, step: 0.5, nominal: 28 },
  'pid': { name: 'moisture', min: 30, max: 60, step: 1.0, nominal: 35 },
  'ultrasonic': { name: 'hydraulic_pressure', min: 70, max: 90, step: 1.0, nominal: 74 },
  'flame': { name: 'vibration_hz', min: 10, max: 30, step: 0.5, nominal: 12 },
};

let inMemorySensors = []; // Fallback if MongoDB is not running

// ─── Per-zone operational state (Phase 1: new signal types) ───
const zoneOpsState = {
  'Zone 1': { maintenance_status: 'normal', maint_sticky_until: 0 },
  'Zone 2': { maintenance_status: 'normal', maint_sticky_until: 0 },
  'Zone 3': { maintenance_status: 'normal', maint_sticky_until: 0 },
};

// Manual overrides for the new fields (set by scenario buttons)
const opsOverrides = {
  'Zone 1': {},
  'Zone 2': {},
  'Zone 3': {},
};

// Initialize sensors in DB based on coordinates
async function initSensors() {
  const isMongoConnected = mongoose.connection.readyState === 1;
  if (isMongoConnected) {
    try {
      await Sensor.deleteMany({}); // Reset dynamically for the new model
    } catch (e) {
      console.log('MongoDB not available for deleteMany');
    }
  }

  const newSensors = [];
  coordsData.forEach(item => {
    const lowerId = item.id.toLowerCase();
    if (lowerId.includes('zone') || lowerId.includes('cctv')) return;

    // Determine zone based on bounding box
    const [x, y, z] = item.position;
    let foundZone = 'Unknown Zone';
    for (const [zName, zObj] of Object.entries(zones)) {
      if (zObj.minX !== undefined) {
        // slight margin of 0.05 (coordinates are very small)
        if (x >= zObj.minX - 0.05 && x <= zObj.maxX + 0.05 && 
            z >= zObj.minZ - 0.05 && z <= zObj.maxZ + 0.05) {
          foundZone = zName;
          break;
        }
      }
    }

    // Map to config
    let mappedConfig = null;
    if (lowerId === 'temperature sensorsaa') mappedConfig = { name: 'core_temp_1', min: 65, max: 85, step: 1.0, nominal: 68 };
    else if (lowerId === 'temperature sensors.001') mappedConfig = { name: 'core_temp_3', min: 65, max: 85, step: 1.0, nominal: 68 };
    else if (lowerId === 'temperature sensors') mappedConfig = { name: 'core_temp_2', min: 65, max: 85, step: 1.0, nominal: 68 };
    else {
      for (const [key, config] of Object.entries(SENSOR_TYPE_MAP)) {
        if (lowerId.includes(key)) {
          mappedConfig = config;
          break;
        }
      }
    }

    if (mappedConfig) {
      newSensors.push({
        originalId: item.id,
        name: mappedConfig.name,
        zone: foundZone,
        value: mappedConfig.nominal,
        min: mappedConfig.min,
        max: mappedConfig.max,
        step: mappedConfig.step,
        nominal: mappedConfig.nominal
      });
    }
  });

  inMemorySensors = newSensors.map(s => ({ ...s }));

  if (isMongoConnected && newSensors.length > 0) {
    try {
      await Sensor.insertMany(newSensors);
      console.log(`Initialized ${newSensors.length} simulation sensors in DB based on 3D coordinates`);
    } catch (e) {
      console.log('MongoDB not available for insertMany');
    }
  } else if (!isMongoConnected) {
    console.log(`Initialized ${newSensors.length} in-memory sensors (MongoDB unavailable)`);
  }
}

// ─── Initialize Sensors on Boot ───
// Called immediately to populate in-memory array regardless of mongo state
initSensors();

// ─── Maintenance status simulation (sticky state, changes occasionally) ───
const MAINT_STATES = ['normal', 'scheduled_maintenance', 'active_maintenance'];
setInterval(() => {
  const now = Date.now();
  for (const z of Object.keys(zoneOpsState)) {
    // If there's an override, use it and skip simulation
    if (opsOverrides[z].maintenance_status !== undefined) {
      zoneOpsState[z].maintenance_status = opsOverrides[z].maintenance_status;
      zoneOpsState[z].maint_sticky_until = now + 60000; // stick for 60s after override
      continue;
    }
    // Only change if sticky period has expired
    if (now < zoneOpsState[z].maint_sticky_until) continue;
    // ~5% chance to transition each tick (every 2s)
    if (Math.random() < 0.05) {
      const newState = MAINT_STATES[Math.floor(Math.random() * MAINT_STATES.length)];
      zoneOpsState[z].maintenance_status = newState;
      // Sticky for 30-90 seconds
      zoneOpsState[z].maint_sticky_until = now + (30000 + Math.random() * 60000);
    }
  }
}, 2000);

// ─── Shift changeover: true for ~2min every ~3min of wall-clock time ───
function isShiftChangeover(zoneIdx) {
  // Each zone staggers by 30s so they don't all flip at once
  const offset = zoneIdx * 30000;
  const cycleMs = 3 * 60 * 1000; // 3-minute cycle
  const windowMs = 2 * 60 * 1000; // 2-minute window
  const elapsed = (Date.now() + offset) % cycleMs;
  return elapsed < windowMs;
}

function getShiftChangeover(zoneName) {
  // Check override first
  if (opsOverrides[zoneName].shift_changeover !== undefined) {
    return opsOverrides[zoneName].shift_changeover;
  }
  const zoneIdx = zoneName === 'Zone 1' ? 0 : zoneName === 'Zone 2' ? 1 : 2;
  return isShiftChangeover(zoneIdx);
}

// ─── Sensor Simulation Loop ───
setInterval(async () => {
  const isMongoConnected = mongoose.connection.readyState === 1;
  
  try {
    const sensors = isMongoConnected ? await Sensor.find() : inMemorySensors;
    if (!sensors || sensors.length === 0) return;

    for (let s of sensors) {
      // Mean-reverting random walk with rare spikes for authentic simulation
      const noise = (Math.random() - 0.5) * s.step * 1.5;
      const revert = ((s.nominal || s.min) - s.value) * 0.05; // slowly pull back to nominal
      const spike = Math.random() < 0.02 ? s.step * 3 : 0; // 2% chance of an upward spike
      
      let newVal = s.value + noise + revert + spike;
      // Clamp to min/max
      newVal = Math.max(s.min, Math.min(s.max, newVal));
      
      if (isMongoConnected) {
        await Sensor.updateOne({ _id: s._id }, { $set: { value: newVal } });
      } else {
        s.value = newVal;
      }
    }
  } catch (err) {
    console.error('Simulation tick error:', err);
  }
}, 1000); // 1-second simulation tick


// ─── CCTV Simulation (YOLOv5 dummy data) ───
let workers = [
  { id: 1, x: 80, y: 160, w: 110, h: 180, label: 'Worker 1', conf: 89, risk: true, type: 'person' },
  { id: 2, x: 310, y: 140, w: 120, h: 190, label: 'Worker 2', conf: 92, risk: true, type: 'person' },
];

setInterval(() => {
  // Jitter bounding boxes
  workers = workers.map(w => ({
    ...w,
    x: w.x + (Math.random() - 0.5) * 4,
    y: w.y + (Math.random() - 0.5) * 3,
    conf: Math.max(70, Math.min(99, w.conf + Math.floor((Math.random() - 0.5) * 5)))
  }));
}, 1000);


// ─── API Endpoints ───

// Get all sensor readings (Used by Python Backend)
app.get('/api/sensors', async (req, res) => {
  const isMongoConnected = mongoose.connection.readyState === 1;
  const sensors = isMongoConnected ? await Sensor.find() : inMemorySensors;
  // Return format expected by Python backend: array of {name, zone, value}
  const sensorData = sensors.map(s => ({
    name: s.name,
    zone: s.zone,
    value: s.value
  }));
  
  // Append per-zone operational state (maintenance_status, shift_changeover)
  const zoneOps = {};
  for (const z of ['Zone 1', 'Zone 2', 'Zone 3']) {
    zoneOps[z] = {
      maintenance_status: zoneOpsState[z].maintenance_status,
      shift_changeover: getShiftChangeover(z),
    };
  }
  
  res.json({ sensors: sensorData, zone_ops: zoneOps });
});

// Update a sensor value (manual override)
app.put('/api/sensors/:name', async (req, res) => {
  const { name } = req.params;
  const { value } = req.body;
  
  const isMongoConnected = mongoose.connection.readyState === 1;
  if (isMongoConnected) {
    const sensor = await Sensor.findOneAndUpdate({ name }, { value }, { new: true });
    if (!sensor) return res.status(404).json({ message: 'Sensor not found' });
    res.json(sensor);
  } else {
    const sensor = inMemorySensors.find(s => s.name === name);
    if (!sensor) return res.status(404).json({ message: 'Sensor not found' });
    sensor.value = value;
    res.json(sensor);
  }
});

// Get CCTV bounding boxes
app.get('/api/cctv', (req, res) => {
  res.json({
    timestamp: new Date().toISOString(),
    boxes: workers
  });
});

// ─── Scenario Endpoints (Phase 1) ───
app.post('/api/scenario/maintenance_gas', (req, res) => {
  // Set Zone 2: active_maintenance + high H2S gas
  opsOverrides['Zone 2'].maintenance_status = 'active_maintenance';
  const h2sSensor = inMemorySensors.find(s => s.name === 'h2s_gas' && s.zone === 'Zone 2');
  if (h2sSensor) h2sSensor.value = 85;
  res.json({ message: 'Scenario triggered: Maintenance + Gas Spike in Zone 2' });
});

app.post('/api/scenario/shift_pressure', (req, res) => {
  // Set Zone 2: shift_changeover + high hydraulic pressure
  opsOverrides['Zone 2'].shift_changeover = true;
  const presSensor = inMemorySensors.find(s => s.name === 'hydraulic_pressure' && s.zone === 'Zone 2');
  if (presSensor) presSensor.value = 115;
  // Also set Zone 1 flow sensor high
  const flowSensor = inMemorySensors.find(s => s.name === 'flow_sensor' && s.zone === 'Zone 1');
  if (flowSensor) flowSensor.value = 190;
  res.json({ message: 'Scenario triggered: Shift Change + Pressure Spike' });
});

app.post('/api/scenario/clear_ops', (req, res) => {
  // Clear all ops overrides
  for (const z of Object.keys(opsOverrides)) {
    opsOverrides[z] = {};
  }
  for (const z of Object.keys(zoneOpsState)) {
    zoneOpsState[z].maintenance_status = 'normal';
    zoneOpsState[z].maint_sticky_until = 0;
  }
  res.json({ message: 'All operational overrides cleared' });
});

// Simple health endpoint
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Simulation Server listening on port ${PORT}`));
