require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
app.use(cors());
app.use(express.json());

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected'))
.catch(err => console.error('MongoDB connection error:', err));

// Simple schema for sensor reading
const sensorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  value: { type: Number, required: true },
}, { timestamps: true });

const Sensor = mongoose.model('Sensor', sensorSchema);

// Initialize dummy sensors if none exist
async function initSensors() {
  const count = await Sensor.countDocuments();
  if (count === 0) {
    const defaults = [
      { name: 'gasLevel', value: 70 },
      { name: 'temperature', value: 30 },
      { name: 'pressure', value: 101 },
    ];
    await Sensor.insertMany(defaults);
    console.log('Initialized dummy sensors');
  }
}
initSensors();

// Get all sensor readings
app.get('/api/sensors', async (req, res) => {
  const sensors = await Sensor.find();
  res.json(sensors);
});

// Update a sensor value (simulation control)
app.put('/api/sensors/:name', async (req, res) => {
  const { name } = req.params;
  const { value } = req.body;
  const sensor = await Sensor.findOneAndUpdate({ name }, { value }, { new: true });
  if (!sensor) return res.status(404).json({ message: 'Sensor not found' });
  res.json(sensor);
});

// Simple health endpoint
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
