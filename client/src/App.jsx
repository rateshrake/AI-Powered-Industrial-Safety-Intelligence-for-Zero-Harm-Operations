// src/App.jsx
import React, { useEffect, useState, useCallback, useRef, lazy, Suspense } from 'react';
import axios from 'axios';

// Lazy-load each page so only the active tab's JS is parsed on first load
const ThreeScene    = lazy(() => import('./components/ThreeScene'));
const AnalyticsPage = lazy(() => import('./components/AnalyticsPage'));
const AlertsPage    = lazy(() => import('./components/AlertsPage'));
const CCTVPage      = lazy(() => import('./components/CCTVPage'));

// Shared suspense fallback — matches the dark background
const PageLoader = () => (
  <div className="flex-1 flex items-center justify-center">
    <span className="text-xs font-mono text-on-surface-variant/40 animate-pulse">Loading module…</span>
  </div>
);

// ── Sensor metadata: icons, labels, units, danger thresholds ──
const SENSOR_META = {
  h2s_gas:             { icon: 'gas_meter',       label: 'H₂S Gas Concentration', unit: 'ppm',  min: 0,   max: 100, dangerAbove: 20 },
  core_temp_1:           { icon: 'thermostat',       label: 'Core Vessel Temp 1',      unit: '°C',   min: 0,   max: 150, dangerAbove: 90 },
  core_temp_2:           { icon: 'thermostat',       label: 'Core Vessel Temp 2',      unit: '°C',   min: 0,   max: 150, dangerAbove: 90 },
  core_temp_3:           { icon: 'thermostat',       label: 'Core Vessel Temp 3',      unit: '°C',   min: 0,   max: 150, dangerAbove: 90 },
  ir_sensor:           { icon: 'infrared',         label: 'IR Thermal Sensor',     unit: '°C',   min: 0,   max: 120, dangerAbove: 60 },
  electrochemical:     { icon: 'science',          label: 'Electrochemical Sensor',unit: 'ppm',  min: 0,   max: 50,  dangerAbove: 15 },
  hydraulic_pressure:  { icon: 'compress',         label: 'Hydraulic Pressure',    unit: 'PSI',  min: 0,   max: 120, dangerAbove: 95 },
  flow_sensor:         { icon: 'water_drop',       label: 'Flow Sensor',             unit: 'L/m',  min: 0,   max: 200, dangerAbove: 160 },
  moisture:            { icon: 'humidity_mid',      label: 'Moisture Sensor',       unit: '%',    min: 0,   max: 100, dangerAbove: 70 },
  vibration_hz:        { icon: 'vibration',        label: 'Vibration Sensor',      unit: 'Hz',   min: 0,   max: 50,  dangerAbove: 25 },
  humidity:            { icon: 'humidity_high',     label: 'Humidity Sensor',       unit: '%RH',  min: 0,   max: 100, dangerAbove: 80 },
  pressure_sensor:     { icon: 'speed',            label: 'Pressure Sensor',       unit: 'kPa',  min: 0,   max: 200, dangerAbove: 115 },
  catalytic_sensor:    { icon: 'local_fire_department', label: 'Catalytic (LEL)',   unit: '%LEL', min: 0,   max: 100, dangerAbove: 20 },
};

function getSensorStatusColor(sensorName, value) {
  const meta = SENSOR_META[sensorName];
  if (!meta) return 'text-primary border-primary/20 bg-primary/5';
  if (value > meta.dangerAbove) return 'text-error border-error/30 bg-error/10';
  if (value > meta.dangerAbove * 0.75) return 'text-warning border-warning/30 bg-warning/10';
  return 'text-primary border-primary/20 bg-primary/5';
}

function App() {
  const [sensors, setSensors] = useState([]);
  const [wsState, setWsState] = useState(null);
  const [activeTab, setActiveTab] = useState('digital-twin');
  const [role, setRole] = useState('Safety Officer');
  const [isConnected, setIsConnected] = useState(true);
  const wsRef = useRef(null);
  
  const getTabsForRole = () => {
    switch(role) {
      case 'Executive': return ['analytics', 'cctv'];
      case 'Field Worker': return ['digital-twin', 'alerts'];
      case 'Safety Officer': default: return ['digital-twin', 'analytics', 'alerts', 'cctv'];
    }
  };
  const availableTabs = getTabsForRole();
  
  useEffect(() => {
    if (!availableTabs.includes(activeTab)) {
      setActiveTab(availableTabs[0]);
    }
  }, [role, activeTab, availableTabs]);

  // ── WebSocket connection to Python backend ──
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${protocol}://${window.location.host}/ws`;
    let ws;

    function connect() {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => setIsConnected(true);

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setWsState(data);

          // Build flat sensor list from telemetry for sliders
          if (data.telemetry) {
            const flat = [];
            for (const [zone, readings] of Object.entries(data.telemetry)) {
              for (const [sName, sVal] of Object.entries(readings)) {
                flat.push({ name: sName, zone, value: Math.round(sVal * 10) / 10 });
              }
            }
            setSensors(flat);
          }
        } catch { /* ignore parse errors */ }
      };

      ws.onclose = () => {
        setIsConnected(false);
        setTimeout(connect, 2000);
      };
    }

    connect();
    return () => { if (ws) ws.close(); };
  }, []);

  // ── REST fallback: poll /api/sensors if WS hasn't connected yet ──
  useEffect(() => {
    if (wsState) return; // WS is active, no need to poll
    const fetchSensors = async () => {
      try {
        const res = await axios.get('/api/sensors');
        setSensors(res.data);
      } catch { /* backend not ready yet */ }
    };
    fetchSensors();
    const interval = setInterval(fetchSensors, 2000);
    return () => clearInterval(interval);
  }, [wsState]);

  // ── Slider change → POST /override ──
  const updateSensor = useCallback(async (sensorName, zone, value) => {
    try {
      await axios.post('/override', { zone, sensor: sensorName, value });
      setSensors(prev => prev.map(s =>
        s.name === sensorName && s.zone === zone ? { ...s, value } : s
      ));
    } catch (err) {
      console.error('Override error', err);
    }
  }, []);

  // ── Clear all overrides ──
  const clearAll = useCallback(async () => {
    try {
      await axios.post('/clear_overrides');
    } catch (err) {
      console.error('Clear error', err);
    }
  }, []);

  // ── Trigger Predefined Scenario ──
  const triggerScenario = useCallback(async (scenario) => {
    try {
      if (scenario === 'gas_leak') {
        await axios.post('/override', { zone: 'Zone A', sensor: 'h2s_gas', value: 85 });
      } else if (scenario === 'pressure_spike') {
        await axios.post('/override', { zone: 'Zone B', sensor: 'hydraulic_pressure', value: 115 });
        await axios.post('/override', { zone: 'Zone B', sensor: 'flow_sensor', value: 190 });
      } else if (scenario === 'overheating') {
        await axios.post('/override', { zone: 'Zone A', sensor: 'core_temp', value: 140 });
        await axios.post('/override', { zone: 'Zone C', sensor: 'vibration_hz', value: 45 });
      }
    } catch (err) {
      console.error('Scenario error', err);
    }
  }, []);

  // ── Agent log color map ──
  const logColor = (level) => {
    switch (level) {
      case 'EMERGENCY': return 'text-[#ff2222] font-bold';
      case 'CRITICAL':  return 'text-[#db3d44] font-bold';
      case 'WARNING':   return 'text-[#dbac3b] font-bold';
      case 'AUDIT':     return 'text-[#ab68ff] font-bold';
      case 'ANALYSIS':  return 'text-[#4caf50] font-bold';
      case 'INFO':      return 'text-[#49a9b7] font-bold';
      default:          return 'text-white/60';
    }
  };

  // Get agent logs and heatmap zones from WS state
  const agentLogs = wsState?.agent_logs || [];
  const globalStatus = wsState?.global_status || 'NORMAL';
  const heatmapZones = wsState?.heatmap_zones || [];

  // Status indicator color
  const statusIndicator = globalStatus === 'EMERGENCY'
    ? 'bg-red-500 animate-ping'
    : globalStatus === 'CRITICAL'
    ? 'bg-red-400 animate-pulse'
    : 'bg-primary animate-pulse';

  const statusLabel = globalStatus === 'NORMAL' ? 'SYSTEM ACTIVE' : globalStatus;
  const statusBorder = globalStatus === 'NORMAL'
    ? 'border-primary/20 bg-primary/10'
    : 'border-error/30 bg-error/10';

  // Group sensors by zone for display
  const zoneOrder = ['Zone 1', 'Zone 2', 'Zone 3'];
  const sensorsByZone = {};
  for (const s of sensors) {
    if (!sensorsByZone[s.zone]) sensorsByZone[s.zone] = [];
    sensorsByZone[s.zone].push(s);
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background text-on-surface font-body select-none">
      {/* Top Navigation */}
      <header data-testid="header" className="fixed top-0 w-full z-50 flex flex-col items-center mt-6 gap-3 pointer-events-none">
        
        {/* Center: Glass Nav Bar & Role Selector */}
        <div className="flex gap-4 pointer-events-auto">
          <nav className="hidden md:flex items-center gap-8 px-8 py-3 bg-white/5 backdrop-blur-md backdrop-saturate-150 border border-white/10 rounded-full shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
            {availableTabs.map(tab => (
              <button 
                key={tab}
                onClick={() => setActiveTab(tab)} 
                className={`font-display text-[13px] font-bold tracking-[0.15em] uppercase transition-all ${
                  activeTab === tab 
                    ? 'text-[#4cdcd8] drop-shadow-[0_0_8px_rgba(76,220,216,0.5)]' 
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {tab.replace('-', ' ')}
                {tab === 'cctv' && ' FEEDS'}
              </button>
            ))}
          </nav>
          
          <select 
            value={role} 
            onChange={(e) => setRole(e.target.value)}
            className="bg-[#121a2f] border border-white/20 rounded-full px-4 py-2 text-[11px] font-display font-bold tracking-[0.15em] uppercase text-[#4cdcd8] outline-none cursor-pointer hover:bg-white/10 transition-colors shadow-[0_0_15px_rgba(76,220,216,0.2)]"
          >
            <option value="Safety Officer">ROLE: Safety Officer</option>
            <option value="Executive">ROLE: Executive</option>
            <option value="Field Worker">ROLE: Field Worker</option>
          </select>
        </div>

        {/* Global Error Banner */}
        {!isConnected && (
          <div className="pointer-events-auto flex items-center justify-center gap-2 bg-red-500/20 border border-red-500/50 backdrop-blur-md px-6 py-1.5 rounded-full shadow-[0_0_15px_rgba(255,0,0,0.3)] animate-pulse">
            <span className="material-symbols-outlined text-red-400 text-sm">wifi_off</span>
            <span className="text-red-400 text-[10px] font-mono font-bold tracking-widest uppercase">Connection Lost — Autonomous Systems Degraded — Attempting Reconnect...</span>
          </div>
        )}
      </header>

      {/* Main Workspace */}
      <main className="pt-16 flex flex-1 overflow-hidden min-h-0 relative">
        {/* Background Viewport - ThreeJS Canvas or Analytics Page */}
        <div className="absolute inset-0 z-0">
          {activeTab === 'digital-twin' && (
            <section data-testid="center-viewport" className="w-full h-full relative bg-surface-container-lowest overflow-hidden digital-twin-grid">
              <Suspense fallback={<PageLoader />}>
                <ThreeScene sensors={sensors} heatmapZones={heatmapZones} />
              </Suspense>
            </section>
          )}
          {activeTab === 'analytics' && (
            <section className="w-full h-full relative bg-background overflow-hidden">
              <Suspense fallback={<PageLoader />}>
                <AnalyticsPage sensors={sensors} />
              </Suspense>
            </section>
          )}
          {activeTab === 'alerts' && (
            <section className="w-full h-full relative bg-background overflow-hidden">
              <Suspense fallback={<PageLoader />}>
                <AlertsPage sensors={sensors} />
              </Suspense>
            </section>
          )}
          {activeTab === 'cctv' && (
            <section className="w-full h-full relative bg-background overflow-hidden">
              <Suspense fallback={<PageLoader />}>
                <CCTVPage />
              </Suspense>
            </section>
          )}
        </div>

        {activeTab === 'digital-twin' && (
          <>
            {/* Left Sidebar - Sensor Control Panel */}
            <aside data-testid="left-sidebar" className="w-72 bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-2xl backdrop-saturate-150 border-r border-white/10 shadow-[8px_0_32px_rgba(0,0,0,0.5)] p-5 flex flex-col gap-4 overflow-hidden min-h-0 z-10 relative pointer-events-auto">
              <div className="shrink-0">
                <div className="flex items-center gap-3 mb-6">
                  <button 
                    onClick={clearAll}
                    className="flex-1 py-2.5 rounded-full border text-[11px] font-display font-bold tracking-widest transition-all duration-300 bg-[#161719] border-white/5 text-white hover:bg-white/10 shadow-sm"
                  >
                    RESET ALL
                  </button>
                  <div className={`flex-1 py-2.5 rounded-full border flex items-center justify-center gap-2 shadow-sm ${statusBorder}`}>
                    <div className={`w-2 h-2 rounded-full ${statusIndicator}`} />
                    <span className="font-mono text-[11px] font-bold tracking-widest uppercase" style={{ color: globalStatus === 'NORMAL' ? 'var(--primary)' : '#db3d44' }}>
                      {statusLabel}
                    </span>
                  </div>
                </div>

                <h2 className="font-display text-base font-bold tracking-wider text-on-surface uppercase mb-1">Telemetry Control</h2>
                <p className="text-on-surface-variant text-xs">Trigger predefined scenarios or manually override individual sensors.</p>
                
                <div className="grid grid-cols-2 gap-2 mt-4">
                  <button onClick={() => triggerScenario('gas_leak')} className="py-2 text-[10px] rounded bg-error/10 border border-error/20 hover:bg-error/30 text-error font-bold transition-all shadow-sm">🚨 Gas Leak</button>
                  <button onClick={() => triggerScenario('pressure_spike')} className="py-2 text-[10px] rounded bg-warning/10 border border-warning/20 hover:bg-warning/30 text-warning font-bold transition-all shadow-sm">⚠️ Pressure Spike</button>
                  <button onClick={() => triggerScenario('overheating')} className="py-2 text-[10px] rounded bg-error/10 border border-error/20 hover:bg-error/30 text-error font-bold transition-all shadow-sm">🔥 Overheating</button>
                  <button onClick={clearAll} className="py-2 text-[10px] rounded bg-white/5 border border-white/10 hover:bg-white/20 text-on-surface font-bold transition-all shadow-sm">✅ Normal Ops</button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pr-2 -mr-2 flex flex-col gap-4 min-h-0 custom-scrollbar">
                {zoneOrder.map(zone => (
                  <div key={zone}>
                    <h3 className="font-display text-xs font-bold tracking-widest text-on-surface-variant/70 uppercase mb-2 pl-1">{zone}</h3>
                    <div className="flex flex-col gap-3">
                      {(sensorsByZone[zone] || []).map(sensor => {
                        const meta = SENSOR_META[sensor.name] || { icon: 'sensors', label: sensor.name, unit: '', min: 0, max: 100, dangerAbove: 80 };
                        return (
                          <div key={`${zone}-${sensor.name}`} className="glass-panel p-3 rounded-xl border border-white/10 bg-white/5 backdrop-blur-md flex flex-col gap-2 shadow-sm transition-all hover:bg-white/10">
                            <div className="flex items-center gap-2">
                              <span className="material-symbols-outlined text-primary text-lg">{meta.icon}</span>
                              <span className="font-display text-xs font-semibold tracking-wide text-on-surface">{meta.label}</span>
                            </div>
                            <div className="flex flex-col gap-2 mt-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold w-16 text-center border shadow-inner ${getSensorStatusColor(sensor.name, sensor.value)}`}>
                                  {Number(sensor.value).toFixed(1)} {meta.unit}
                                </div>
                                <div className="flex flex-1 gap-1">
                                  <button onClick={() => updateSensor(sensor.name, zone, meta.min)} className="flex-1 py-1 text-[9px] rounded bg-white/5 hover:bg-white/20 border border-white/5 text-on-surface-variant font-bold transition-colors">NORM</button>
                                  <button onClick={() => updateSensor(sensor.name, zone, meta.dangerAbove * 0.85)} className="flex-1 py-1 text-[9px] rounded bg-warning/10 hover:bg-warning/30 border border-warning/10 text-warning font-bold transition-colors">WARN</button>
                                  <button onClick={() => updateSensor(sensor.name, zone, meta.max * 0.95)} className="flex-1 py-1 text-[9px] rounded bg-error/10 hover:bg-error/30 border border-error/10 text-error font-bold transition-colors">CRIT</button>
                                </div>
                              </div>
                              <input 
                                type="range" 
                                min={meta.min} 
                                max={meta.max} 
                                step="0.1" 
                                value={sensor.value} 
                                onChange={(e) => updateSensor(sensor.name, zone, parseFloat(e.target.value))} 
                                className="w-full accent-primary h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="shrink-0 pt-4 border-t border-white/10 text-center">
                <span className="text-[10px] font-mono text-white/50">
                  Backend: FastAPI + Gemini AI · 6 Agents Active
                </span>
              </div>
            </aside>

            {/* Center spacer to keep sidebars apart */}
            <div className="flex-1 pointer-events-none z-10 relative"></div>

            {/* Right Sidebar - Live Agentic Log */}
            <aside data-testid="right-sidebar" className="w-80 bg-gradient-to-bl from-white/10 to-white/5 backdrop-blur-2xl backdrop-saturate-150 border-l border-white/10 shadow-[-8px_0_32px_rgba(0,0,0,0.5)] p-5 flex flex-col gap-4 overflow-hidden z-10 relative pointer-events-auto">
              <div className="flex items-center justify-between shrink-0">
                <h2 className="font-display text-[15px] font-bold tracking-wide text-on-surface">Live Agentic Log</h2>
                <span className="text-[10px] font-mono text-white/50 bg-black/30 px-2 py-1 rounded-full border border-white/10">{agentLogs.length} entries</span>
              </div>

              <div className="flex-1 min-h-0 rounded-lg bg-black/30 border border-white/10 p-4 font-mono text-[11px] flex flex-col gap-2 overflow-y-auto shadow-inner text-white/80 leading-relaxed tracking-wide custom-scrollbar backdrop-blur-md">
                {agentLogs.length === 0 && (
                  <div className="text-white/30 text-center py-8">Waiting for agent activity…</div>
                )}
                {agentLogs.map((log, i) => (
                  <div key={i} className="flex flex-col gap-1 border-b border-white/5 pb-2 last:border-0 last:pb-0">
                    <div className="flex gap-2 items-center text-[10px] flex-wrap">
                      <span className={logColor(log.level)}>[{log.level}]</span>
                      <span className="text-white/60 font-bold">{log.source}</span>
                    </div>
                    <span className="text-white/90 break-words">{log.message}</span>
                  </div>
                ))}
                <div className="animate-pulse mt-1">
                  <span className="text-white/30">_</span>
                </div>
              </div>

              {/* Active Permits Status */}
              {wsState?.active_permits && (
                <div className="mt-2 shrink-0">
                  <h3 className="font-display text-xs font-bold tracking-widest text-white/60 uppercase mb-2">Permit Status</h3>
                  <div className="flex flex-col gap-1">
                    {Object.entries(wsState.active_permits).map(([pid, permitInfo]) => (
                      <div key={pid} className={`flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs font-mono backdrop-blur-sm shadow-sm ${
                        permitInfo.status === 'ACTIVE' ? 'border-green-500/30 bg-green-500/10 text-green-400' :
                        permitInfo.status === 'REVOKED' ? 'border-red-500/30 bg-red-500/10 text-red-400' :
                        'border-yellow-500/30 bg-yellow-500/10 text-yellow-400'
                      }`}>
                        <span>{pid}</span>
                        <span className="font-bold">{permitInfo.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
