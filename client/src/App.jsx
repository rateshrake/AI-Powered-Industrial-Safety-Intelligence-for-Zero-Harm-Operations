// src/App.jsx
import React, { useEffect, useState, useCallback, useMemo, lazy, Suspense } from 'react';
import axios from 'axios';

// Lazy-load each page so only the active tab's JS is parsed on first load
const ThreeScene    = lazy(() => import('./components/ThreeScene'));
const AnalyticsPage = lazy(() => import('./components/AnalyticsPage'));
const AlertsPage    = lazy(() => import('./components/AlertsPage'));

// Shared suspense fallback — matches the dark background
const PageLoader = () => (
  <div className="flex-1 flex items-center justify-center">
    <span className="text-xs font-mono text-on-surface-variant/40 animate-pulse">Loading module…</span>
  </div>
);

function App() {
  const [sensors, setSensors] = useState([]);
  const [isSimulatingNoise, setIsSimulatingNoise] = useState(false);
  const [activeTab, setActiveTab] = useState('digital-twin');

  // Stable ref — won't cause useEffect to re-run
  const fetchSensors = useCallback(async () => {
    try {
      const res = await axios.get('/api/sensors');
      setSensors(res.data);
    } catch (err) {
      console.error('Failed to fetch sensors', err);
    }
  }, []);

  useEffect(() => {
    fetchSensors();
    const interval = setInterval(fetchSensors, 2000);
    return () => clearInterval(interval);
  }, [fetchSensors]);

  // Handler to simulate sensor change (user control via range sliders)
  const updateSensor = useCallback(async (name, value) => {
    try {
      await axios.put(`/api/sensors/${name}`, { value });
      setSensors(prev => prev.map(s => (s.name === name ? { ...s, value } : s)));
    } catch (err) {
      console.error('Update sensor error', err);
    }
  }, []);

  // Optional: Auto-fluctuation noise simulation effect
  useEffect(() => {
    if (!isSimulatingNoise) return;

    const noiseInterval = setInterval(async () => {
      // Fluctuate each sensor value randomly by +/- 1 or 2
      const updatedPromises = sensors.map(async (sensor) => {
        const delta = Math.floor(Math.random() * 5) - 2; // -2, -1, 0, 1, 2
        let newValue = sensor.value + delta;
        newValue = Math.max(0, Math.min(100, newValue));
        
        try {
          await axios.put(`/api/sensors/${sensor.name}`, { value: newValue });
        } catch (err) {
          console.error(err);
        }
      });
      await Promise.all(updatedPromises);
      fetchSensors();
    }, 1500);

    return () => clearInterval(noiseInterval);
  }, [isSimulatingNoise, sensors]);

  const getSensorStatusColor = (name, value) => {
    if (name === 'gasLevel') {
      if (value > 80) return 'text-error border-error/30 bg-error/10';
      if (value > 60) return 'text-warning border-warning/30 bg-warning/10';
      return 'text-primary border-primary/20 bg-primary/5';
    }
    if (name === 'temperature') {
      if (value > 85) return 'text-error border-error/30 bg-error/10';
      if (value > 70) return 'text-warning border-warning/30 bg-warning/10';
      return 'text-primary border-primary/20 bg-primary/5';
    }
    if (name === 'pressure') {
      if (value > 85) return 'text-error border-error/30 bg-error/10';
      if (value > 75) return 'text-warning border-warning/30 bg-warning/10';
      return 'text-primary border-primary/20 bg-primary/5';
    }
    return 'text-primary border-primary/20 bg-primary/5';
  };

  const getSensorIcon = (name) => {
    switch (name) {
      case 'gasLevel': return 'gas_meter';
      case 'temperature': return 'thermostat';
      case 'pressure': return 'compress';
      default: return 'sensors';
    }
  };

  const getSensorLabel = (name) => {
    switch (name) {
      case 'gasLevel': return 'H2S Gas Concentration';
      case 'temperature': return 'Core Vessel Temp';
      case 'pressure': return 'Hydraulic Pressure';
      default: return name;
    }
  };

  const getSensorUnit = (name) => {
    switch (name) {
      case 'gasLevel': return 'ppm';
      case 'temperature': return '°C';
      case 'pressure': return 'PSI';
      default: return '';
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background text-on-surface font-body select-none">
      {/* Top Navigation */}
      <header data-testid="header" className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl border-b border-white/10 shadow-sm flex justify-between items-center h-16 px-8">
        <div className="flex items-center gap-6">
          <span className="font-display text-2xl font-extrabold text-primary tracking-tight flex items-center gap-2">
            <span className="material-symbols-outlined text-3xl">shield</span>
            INDUSTRIAL SENTINEL
          </span>
          <nav className="hidden md:flex gap-1">
            <button onClick={() => setActiveTab('digital-twin')} className={`font-display text-sm font-semibold tracking-wider px-3 pb-1 border-b-2 transition-colors ${ activeTab === 'digital-twin' ? 'text-primary border-primary' : 'text-on-surface-variant border-transparent hover:text-primary'}`}>DIGITAL TWIN</button>
            <button onClick={() => setActiveTab('analytics')} className={`font-display text-sm font-semibold tracking-wider px-3 pb-1 border-b-2 transition-colors ${ activeTab === 'analytics' ? 'text-primary border-primary' : 'text-on-surface-variant border-transparent hover:text-primary'}`}>ANALYTICS</button>
            <button onClick={() => setActiveTab('alerts')} className={`font-display text-sm font-semibold tracking-wider px-3 pb-1 border-b-2 transition-colors ${ activeTab === 'alerts' ? 'text-primary border-primary' : 'text-on-surface-variant border-transparent hover:text-primary'}`}>ALERTS</button>
          </nav>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsSimulatingNoise(prev => !prev)}
            className={`px-4 py-1.5 rounded-full border text-xs font-display font-bold tracking-wider transition-all duration-300 ${
              isSimulatingNoise 
                ? 'bg-secondary/20 border-secondary text-secondary shadow-[0_0_15px_rgba(255,159,28,0.2)]' 
                : 'bg-white/5 border-white/10 text-on-surface-variant hover:bg-white/10'
            }`}
          >
            {isSimulatingNoise ? 'SIMULATION: ON' : 'SIMULATION: OFF'}
          </button>

          <div className="bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
            <span className="font-mono text-xs text-primary font-semibold tracking-wider">SYSTEM ACTIVE</span>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="pt-16 flex flex-1 overflow-hidden h-[calc(100vh-64px)]">
        {/* Left Sidebar - Control Panel */}
        <aside data-testid="left-sidebar" className="w-72 bg-surface-container/90 backdrop-blur-lg border-r border-white/10 p-5 overflow-y-auto flex flex-col gap-6">
          <div>
            <h2 className="font-display text-base font-bold tracking-wider text-on-surface uppercase mb-1">Telemetry Control</h2>
            <p className="text-on-surface-variant text-xs">Simulate environmental variables using the controls below.</p>
          </div>

          <div className="flex-1 flex flex-col gap-6">
            {sensors.map(sensor => (
              <div key={sensor.name} className="glass-panel p-4 rounded-xl border border-white/5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-xl">
                      {getSensorIcon(sensor.name)}
                    </span>
                    <span className="font-display text-sm font-semibold tracking-wide text-on-surface">
                      {getSensorLabel(sensor.name)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={sensor.value}
                    className="flex-1 h-1.5 bg-background rounded-lg appearance-none cursor-pointer accent-primary"
                    onChange={e => updateSensor(sensor.name, Number(e.target.value))}
                  />
                  <div className={`px-2 py-0.5 rounded font-mono text-xs font-bold w-16 text-center border ${getSensorStatusColor(sensor.name, sensor.value)}`}>
                    {sensor.value} {getSensorUnit(sensor.name)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-white/10 text-center">
            <span className="text-[10px] font-mono text-on-surface-variant/60">
              Database Sync: MongoDB Local
            </span>
          </div>
        </aside>

        {/* Center Viewport - ThreeJS Canvas or Analytics Page */}
        {activeTab === 'digital-twin' && (
          <section data-testid="center-viewport" className="flex-1 relative bg-surface-container-lowest overflow-hidden digital-twin-grid">
            <Suspense fallback={<PageLoader />}>
              <ThreeScene sensors={sensors} />
            </Suspense>
          </section>
        )}
        {activeTab === 'analytics' && (
          <section className="flex-1 relative overflow-hidden">
            <Suspense fallback={<PageLoader />}>
              <AnalyticsPage sensors={sensors} />
            </Suspense>
          </section>
        )}
        {activeTab === 'alerts' && (
          <section className="flex-1 relative overflow-hidden">
            <Suspense fallback={<PageLoader />}>
              <AlertsPage sensors={sensors} />
            </Suspense>
          </section>
        )}


        {/* Right Sidebar - Live Agentic Log */}
        <aside data-testid="right-sidebar" className="w-80 bg-surface-container-high/90 backdrop-blur-lg border-l border-white/10 p-5 overflow-y-auto flex flex-col gap-4">
          <div>
            <h2 className="font-display text-[15px] font-bold tracking-wide text-on-surface">Live Agentic Log</h2>
          </div>

          <div className="flex-1 rounded-lg bg-[#0a0f16] border border-white/5 p-4 font-mono text-[11px] flex flex-col gap-3.5 overflow-y-auto shadow-inner text-white/80 leading-relaxed tracking-wide">
            <div>
              <span className="text-[#49a9b7] font-bold">{"[INFO]"}</span> Agent monitoring Node 4...
            </div>
            <div>
              <span className="text-[#db3d44] font-bold">{"[CRITICAL]"}</span> Anomaly detected in Blast Furnace 4 pressure readings.
            </div>
            <div>
              <span className="text-[#dbac3b] font-bold">{"[WARNING]"}</span> H2S levels exceeding safety threshold.
            </div>
            <div>
              <span className="text-[#4caf50] font-bold">{"[ACTION]"}</span> Initiating emergency protocol for Node 4.
            </div>
            <div>
              <span className="text-[#db3d44] font-bold">{"[ALERT]"}</span> Alerting on-site team.
            </div>
            <div>
              <span className="text-[#4caf50] font-bold">{"[ANALYSIS]"}</span> Predicting potential thermal runaway if not stabilized in 5 mins...
            </div>
            <div className="animate-pulse">
              <span className="text-white/30">_</span>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default App;
