// src/components/AnalyticsPage.jsx
// Performance-optimised: memoized zones, single canvas, debounced resize, lazy BlueprintView
import React, { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';
import coordinatesData from './coordinates.json';

// ─── Constants (module-level, never recreated) ────────────────────────────────
const FACTORY_BOUNDS = { minX: -5.4, maxX: 5.4, minZ: -5.4, maxZ: 5.4 };
const STATIC_ALERTS  = [
  { x: 0.63, z: 0.38, label: 'High-Risk Overlap, 3 Workers, Reactor B' },
  { x: 0.55, z: 0.72, label: 'Alert: Personnel in H2S Zone, Maintenance' },
];
const RECENT_ALERTS  = [
  { icon: 'check_circle', color: '#00ff88', text: 'YOLOv5 Detection: Unauthorized entry in Zone C', time: '2m ago' },
  { icon: 'warning',      color: '#ffaa00', text: 'Density Spike: Main Corridor',                   time: '7m ago' },
  { icon: 'gas_meter',    color: '#ff4444', text: 'H2S threshold breached: Zone D',                 time: '14m ago' },
];
const SCHEDULE_HOURS  = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
const SCHEDULE_EVENTS = [
  { label: 'Shift Change',       hour: 13.5, color: '#00d4ff' },
  { label: 'Maintenance Window', hour: 16.0, color: '#ffaa00' },
  { label: 'Production Peak',    hour: 20.0, color: '#ff3333' },
];
const SCHED_START = 13, SCHED_END = 22;
const pct = (h) => ((h - SCHED_START) / (SCHED_END - SCHED_START)) * 100;

// ─── RAG data (module-level, never recreated) ─────────────────────────────────
const RAG_RESPONSES = {
  h2s:         { summary: 'Analysis of 15 incident logs and 3 near-miss records indicates a correlation between H2S sensor spikes in Zone D and scheduled welding maintenance during shift changes.', recommendation: 'Implement 30-minute buffer for welding permits post-venting cycles.' },
  temperature: { summary: 'Core vessel temperature exceeded 85°C on 4 occasions in the last 30 days, all during afternoon production peaks between 14:00–16:30.', recommendation: 'Pre-cool the coolant loop by 15 minutes before peak production windows to reduce thermal overshoot.' },
  pressure:    { summary: 'Hydraulic pressure spikes correlate with simultaneous operation of 3+ pneumatic actuators. Current safety margin is 12%.', recommendation: 'Stagger actuator start sequences by 200ms intervals to prevent simultaneous pressure surge.' },
  default:     { summary: 'No specific pattern found for the query. All sensors are within nominal operating range. System status: NORMAL.', recommendation: 'Continue monitoring at current polling frequency of 2 seconds.' },
};

function getRagResponse(query) {
  const q = query.toLowerCase();
  if (q.includes('h2s') || q.includes('gas')      || q.includes('weld'))     return RAG_RESPONSES.h2s;
  if (q.includes('temp') || q.includes('heat')    || q.includes('cool'))     return RAG_RESPONSES.temperature;
  if (q.includes('pressure') || q.includes('psi') || q.includes('hydraulic')) return RAG_RESPONSES.pressure;
  return RAG_RESPONSES.default;
}

// ─── Lazy-loaded 3D blueprint (avoids loading Three.js until the Analytics tab opens)
const BlueprintView = React.lazy(() => import('./BlueprintView'));

// ─── Heatmap Canvas — only redraws when zones or dimensions actually change ───
const HeatmapCanvas = memo(function HeatmapCanvas({ zones, width, height }) {
  const canvasRef = useRef();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !width || !height) return;
    canvas.width  = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    zones.forEach(zone => {
      const cx = zone.x * width;
      const cy = zone.z * height;
      const r  = zone.radius * Math.min(width, height);
      const g  = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, zone.color + (zone.intensity * 0.85) + ')');
      g.addColorStop(0.5, zone.color + (zone.intensity * 0.45) + ')');
      g.addColorStop(1,   zone.color + '0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [zones, width, height]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none"
      style={{ mixBlendMode: 'screen', opacity: 0.85 }}
    />
  );
});

// ─── Personnel Overlay — SVG for static zones, CSS for dots ──────────────────
// Interval slowed to 2000ms (was 1200ms) to reduce re-renders
const PersonnelOverlay = memo(function PersonnelOverlay({ width, height }) {
  const [persons, setPersons] = useState([
    { id: 1, x: 0.42, z: 0.52, risk: 'high'   },
    { id: 2, x: 0.58, z: 0.41, risk: 'medium' },
    { id: 3, x: 0.28, z: 0.65, risk: 'low'    },
  ]);

  useEffect(() => {
    const id = setInterval(() => {
      setPersons(prev => prev.map(p => ({
        ...p,
        x: Math.min(0.95, Math.max(0.05, p.x + (Math.random() - 0.5) * 0.015)),
        z: Math.min(0.95, Math.max(0.05, p.z + (Math.random() - 0.5) * 0.015)),
      })));
    }, 2000); // slowed from 1200ms
    return () => clearInterval(id);
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none">
      {/* Static SVG for zones — doesn't re-render with persons */}
      <svg className="absolute inset-0" width={width} height={height}>
        <polygon
          points={`${0.55*width},${0.25*height} ${0.78*width},${0.25*height} ${0.78*width},${0.50*height} ${0.55*width},${0.50*height}`}
          fill="rgba(255,0,0,0.08)" stroke="rgba(255,50,50,0.6)" strokeWidth="1.5" strokeDasharray="6,3"
        />
        <text x={0.57*width} y={0.29*height} fill="#ff5555" fontSize="10" fontFamily="monospace">Hazardous Zone</text>
        <polygon
          points={`${0.15*width},${0.55*height} ${0.42*width},${0.55*height} ${0.42*width},${0.80*height} ${0.15*width},${0.80*height}`}
          fill="rgba(255,100,0,0.06)" stroke="rgba(255,150,0,0.5)" strokeWidth="1.5" strokeDasharray="6,3"
        />
        <text x={0.17*width} y={0.59*height} fill="#ff9500" fontSize="10" fontFamily="monospace">Restricted: Chemical Storage</text>
        <path d={`M ${0.30*width},${0.80*height} Q ${0.45*width},${0.60*height} ${0.55*width},${0.45*height}`}
          fill="none" stroke="rgba(0,200,255,0.4)" strokeWidth="2" strokeDasharray="8,4" />

        {/* Alert pins — static, no state */}
        {STATIC_ALERTS.map((a, i) => (
          <g key={i}>
            <circle cx={a.x * width} cy={a.z * height} r="9"
              fill="rgba(255,200,0,0.2)" stroke="#ffcc00" strokeWidth="1.5" />
            <text x={a.x * width + 12} y={a.z * height + 4} fill="#ffcc00"
              fontSize="9" fontFamily="monospace">{a.label}</text>
          </g>
        ))}
      </svg>

      {/* Personnel dots — CSS transitions handle animation, not JS */}
      {persons.map(p => {
        const color = p.risk === 'high' ? '#ff3333' : p.risk === 'medium' ? '#ffaa00' : '#00ffaa';
        return (
          <div key={p.id} className="absolute w-4 h-4 rounded-full border-2"
            style={{
              left: p.x * width - 8, top: p.z * height - 8,
              background: color + '33', borderColor: color,
              boxShadow: `0 0 8px ${color}`,
              transition: 'left 2s ease, top 2s ease', // matches interval
              willChange: 'left, top',
            }} />
        );
      })}
    </div>
  );
});

// ─── Schedule Timeline — pure memo, no state ──────────────────────────────────
const ScheduleTimeline = memo(function ScheduleTimeline() {
  const nowHour = new Date().getHours() + new Date().getMinutes() / 60;
  return (
    <div className="relative mt-4">
      <div className="relative h-8 bg-white/5 rounded-lg overflow-visible">
        <div className="absolute h-full rounded bg-blue-500/10"   style={{ left: `${pct(13)}%`,  width: `${pct(14.5)-pct(13)}%`  }} />
        <div className="absolute h-full rounded bg-yellow-500/15" style={{ left: `${pct(15)}%`,  width: `${pct(17)-pct(15)}%`    }} />
        <div className="absolute h-full rounded bg-red-500/15"    style={{ left: `${pct(19)}%`,  width: `${pct(21)-pct(19)}%`    }} />
        {SCHEDULE_HOURS.map(h => (
          <div key={h} className="absolute top-0 h-full border-l border-white/10" style={{ left: `${pct(h)}%` }}>
            <span className="absolute -bottom-5 text-[9px] font-mono text-on-surface-variant/60 -translate-x-1/2">{h}:00</span>
          </div>
        ))}
        {SCHEDULE_EVENTS.map((e, i) => (
          <div key={i} className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center" style={{ left: `${pct(e.hour)}%` }}>
            <div className="w-3 h-3 rounded-full border-2" style={{ background: e.color + '33', borderColor: e.color }} />
            <span className="absolute -top-5 text-[9px] font-mono whitespace-nowrap" style={{ color: e.color }}>{e.label}</span>
          </div>
        ))}
        {nowHour >= SCHED_START && nowHour <= SCHED_END && (
          <div className="absolute top-0 h-full border-l-2 border-white/60 z-10" style={{ left: `${pct(nowHour)}%` }}>
            <span className="absolute -top-5 text-[9px] font-mono text-white whitespace-nowrap -translate-x-1/2">NOW</span>
          </div>
        )}
      </div>
    </div>
  );
});

// ─── Stat Card — pure memo ────────────────────────────────────────────────────
const StatCard = memo(function StatCard({ icon, label, value, unit, color, trend }) {
  return (
    <div className="glass-panel rounded-xl p-4 flex flex-col gap-2 border border-white/5">
      <div className="flex items-center justify-between">
        <span className="material-symbols-outlined text-xl" style={{ color }}>{icon}</span>
        <span className="text-xs font-mono px-2 py-0.5 rounded-full border"
          style={{ color, borderColor: color + '44', background: color + '15' }}>{trend}</span>
      </div>
      <div className="text-2xl font-display font-bold" style={{ color }}>
        {value}<span className="text-sm ml-1 opacity-60">{unit}</span>
      </div>
      <div className="text-xs text-on-surface-variant">{label}</div>
    </div>
  );
});

// ─── Main Analytics Page ──────────────────────────────────────────────────────
export default function AnalyticsPage({ sensors }) {
  // Derive sensor values once per render
  const gas      = useMemo(() => sensors?.find(s => s.name === 'gasLevel')?.value    ?? 30, [sensors]);
  const temp     = useMemo(() => sensors?.find(s => s.name === 'temperature')?.value ?? 30, [sensors]);
  const pressure = useMemo(() => sensors?.find(s => s.name === 'pressure')?.value    ?? 50, [sensors]);

  // Memoize heat zones — only recalculate when sensor values change
  const heatZones = useMemo(() => [
    { x: 0.35, z: 0.55, radius: 0.18, intensity: gas  / 100,  label: 'Reactor B',          color: 'rgba(255,60,0,'  },
    { x: 0.62, z: 0.38, radius: 0.12, intensity: temp / 100,  label: 'Compressor Room',     color: 'rgba(255,120,0,' },
    { x: 0.5,  z: 0.72, radius: 0.10, intensity: pressure/130,label: 'Ventilation Shaft 4', color: 'rgba(100,200,0,' },
    { x: 0.2,  z: 0.3,  radius: 0.09, intensity: 0.15,        label: 'Assembly Line 1',     color: 'rgba(0,180,255,' },
  ], [gas, temp, pressure]);

  // RAG state
  const [ragQuery,   setRagQuery]   = useState('');
  const [ragResult,  setRagResult]  = useState(null);
  const [ragLoading, setRagLoading] = useState(false);

  const handleRagSearch = useCallback(() => {
    if (!ragQuery.trim()) return;
    setRagLoading(true);
    setRagResult(null);
    setTimeout(() => {
      setRagResult(getRagResponse(ragQuery));
      setRagLoading(false);
    }, 800); // reduced from 1200ms for snappier feel
  }, [ragQuery]);

  // Map container dimensions — debounced to avoid cascading re-renders
  const mapRef      = useRef();
  const [mapDims, setMapDims] = useState({ w: 400, h: 300 });

  useEffect(() => {
    if (!mapRef.current) return;
    let rafId;
    const ro = new ResizeObserver(entries => {
      // Debounce with rAF so we only update once per paint frame
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const { width, height } = entries[0].contentRect;
        setMapDims({ w: Math.round(width), h: Math.round(height) });
      });
    });
    ro.observe(mapRef.current);
    return () => { ro.disconnect(); cancelAnimationFrame(rafId); };
  }, []);

  // Sensor bar data — memoized
  const sensorBars = useMemo(() => [
    { name: 'H2S Gas',    val: gas,      color: '#ff4444' },
    { name: 'Temperature',val: temp,     color: '#ffaa00' },
    { name: 'Pressure',   val: pressure, color: '#a78bfa' },
  ], [gas, temp, pressure]);

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-background text-on-surface p-5 gap-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide">Predictive Intelligence &amp; Analytics</h1>
          <p className="text-xs text-on-surface-variant mt-0.5">AI-powered spatial risk analysis and operational forecasting</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-on-surface-variant/60 border border-white/5 px-3 py-1.5 rounded-lg">
          <span className="material-symbols-outlined text-sm">schedule</span>
          {new Date().toUTCString().slice(0, 25)} UTC
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-3">
        <StatCard icon="gas_meter"   label="H2S Concentration" value={gas}      unit="ppm" color={gas>80?'#ff3333':gas>60?'#ffaa00':'#00ff88'}       trend={gas>60?'▲ ELEVATED':'● NOMINAL'} />
        <StatCard icon="thermostat"  label="Core Vessel Temp"  value={temp}     unit="°C"  color={temp>85?'#ff3333':temp>70?'#ffaa00':'#00d4ff'}       trend={temp>70?'▲ WARNING':'● NOMINAL'} />
        <StatCard icon="compress"    label="Hydraulic Pressure" value={pressure} unit="PSI" color={pressure>85?'#ff3333':pressure>75?'#ffaa00':'#a78bfa'} trend={pressure>75?'▲ HIGH':'● SAFE'} />
        <StatCard icon="people"      label="Personnel Tracked"  value={3}        unit=""    color="#00d4ff" trend="● LIVE" />
      </div>

      {/* RAG Pattern Search */}
      <div className="glass-panel rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary text-lg">psychology</span>
          <span className="font-display text-sm font-semibold text-primary tracking-wider">Pattern Recognition (RAG)</span>
        </div>
        <div className="flex gap-2">
          <input type="text" value={ragQuery}
            onChange={e => setRagQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRagSearch()}
            placeholder="Show me all near-miss incidents involving H2S and welding..."
            className="flex-1 bg-background/60 border border-white/10 rounded-lg px-4 py-2 text-sm font-mono text-on-surface placeholder:text-on-surface-variant/40 outline-none focus:border-primary/50 transition-colors"
          />
          <button onClick={handleRagSearch} disabled={ragLoading}
            className="px-4 py-2 bg-primary/20 border border-primary/30 text-primary rounded-lg text-sm font-display font-semibold hover:bg-primary/30 transition-all disabled:opacity-50 flex items-center gap-2">
            {ragLoading
              ? <><span className="animate-spin material-symbols-outlined text-sm">progress_activity</span> Analyzing...</>
              : <><span className="material-symbols-outlined text-sm">search</span> Search</>}
          </button>
        </div>
        {ragResult && (
          <div className="bg-background/40 border border-primary/20 rounded-lg p-4 flex flex-col gap-2">
            <div className="font-display text-xs font-semibold text-primary tracking-wider mb-1">Generative Summary</div>
            <p className="text-xs text-on-surface leading-relaxed"><span className="font-semibold">Summary:</span> {ragResult.summary}</p>
            <p className="text-xs text-on-surface-variant leading-relaxed"><span className="font-semibold text-yellow-400">Recommendation:</span> {ragResult.recommendation}</p>
          </div>
        )}
      </div>

      {/* Map Row */}
      <div className="grid grid-cols-3 gap-4" style={{ minHeight: 340 }}>

        {/* Heatmap panel — single BlueprintView instance (was duplicated before!) */}
        <div className="col-span-1 glass-panel rounded-xl border border-white/5 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <span className="font-display text-xs font-semibold tracking-wider">Compound Risk Heatmap</span>
            <span className="text-xs font-mono text-on-surface-variant/60">Peak H2S: 18:30, Zone D</span>
          </div>
          <div ref={mapRef} className="relative flex-1 overflow-hidden">
            {/* Single lightweight BlueprintView — lazy loaded */}
            <div className="absolute inset-0" style={{ filter: 'brightness(0.7) contrast(1.2)' }}>
              <React.Suspense fallback={<div className="w-full h-full bg-[#030c18]" />}>
                <BlueprintView />
              </React.Suspense>
            </div>
            <HeatmapCanvas zones={heatZones} width={mapDims.w} height={mapDims.h} />
            {heatZones.map((z, i) => (
              <div key={i} className="absolute text-[9px] font-mono text-white/70 bg-black/50 px-1 rounded pointer-events-none"
                style={{ left: `${z.x*100}%`, top: `${z.z*100}%`, transform: 'translate(-50%,-120%)' }}>
                {z.label}
              </div>
            ))}
          </div>
          <div className="px-4 py-2 border-t border-white/5 flex items-center gap-2">
            <span className="text-[9px] font-mono text-on-surface-variant/60">Gas Hazard Level:</span>
            <div className="flex-1 h-2 rounded-full" style={{ background: 'linear-gradient(to right,#00ff88,#ffaa00,#ff3333)' }} />
            <span className="text-[9px] font-mono text-on-surface-variant/60">Low → Critical</span>
          </div>
        </div>

        {/* Personnel Flow — CSS-only map background instead of a second Canvas */}
        <div className="col-span-2 glass-panel rounded-xl border border-white/5 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <span className="font-display text-xs font-semibold tracking-wider">Personnel Flow &amp; Zone Overlaps</span>
            <div className="flex flex-col gap-1">
              {RECENT_ALERTS.slice(0, 2).map((a, i) => (
                <div key={i} className="flex items-center gap-1.5 text-[10px] font-mono">
                  <span className="material-symbols-outlined text-sm" style={{ color: a.color }}>{a.icon}</span>
                  <span className="text-on-surface-variant/80">{a.text}</span>
                </div>
              ))}
            </div>
          </div>
          {/* Replace second BlueprintView with a dark gradient background — eliminates entire Three.js instance */}
          <div className="relative flex-1 overflow-hidden" style={{ background: 'linear-gradient(135deg,#060d1a 0%,#0a1628 40%,#071220 100%)' }}>
            <PersonnelOverlay width={mapDims.w * 2} height={mapDims.h} />
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="glass-panel rounded-xl border border-white/5 p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-semibold tracking-wider">Operational Schedule Forecast</span>
            <span className="text-xs font-mono text-primary border border-primary/20 px-2 py-0.5 rounded-full bg-primary/5">Next 24 Hours</span>
          </div>
          <ScheduleTimeline />
          <div className="mt-6 flex gap-4 text-[10px] font-mono text-on-surface-variant/60">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-cyan-400 inline-block" />Shift Change</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-400 inline-block" />Maintenance Window</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" />Production Peak</span>
          </div>
        </div>

        <div className="glass-panel rounded-xl border border-white/5 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-semibold tracking-wider">Live Alert Feed</span>
            <span className="text-[9px] font-mono text-error border border-error/20 px-2 py-0.5 rounded-full bg-error/5 animate-pulse">● LIVE</span>
          </div>
          <div className="flex flex-col gap-2">
            {RECENT_ALERTS.map((a, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-white/3 border border-white/5">
                <span className="material-symbols-outlined text-lg mt-0.5" style={{ color: a.color }}>{a.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-on-surface leading-relaxed">{a.text}</p>
                  <p className="text-[10px] font-mono text-on-surface-variant/50 mt-0.5">{a.time}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-col gap-2">
            {sensorBars.map(s => (
              <div key={s.name} className="flex items-center gap-3">
                <span className="text-[10px] font-mono text-on-surface-variant/60 w-24">{s.name}</span>
                <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${s.val}%`, background: s.color, boxShadow: `0 0 6px ${s.color}` }} />
                </div>
                <span className="text-[10px] font-mono w-8 text-right" style={{ color: s.color }}>{s.val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
