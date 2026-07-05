// src/components/AlertsPage.jsx
// Critical Incident Response Center – Agentic AI Safety Dashboard
import React, { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react';

// ─── Real-time Sparkline Chart ────────────────────────────────────────────────
function SparklineChart({ label, unit, data, color, danger, min, max }) {
  const canvasRef = useRef();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    if (data.length < 2) return;

    const lo = min ?? Math.min(...data);
    const hi = max ?? Math.max(...data);
    const range = hi - lo || 1;

    const x = (i) => (i / (data.length - 1)) * W;
    const y = (v) => H - ((v - lo) / range) * (H - 10) - 5;

    // Gradient fill
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, color + '55');
    grad.addColorStop(1, color + '00');

    ctx.beginPath();
    ctx.moveTo(x(0), y(data[0]));
    data.forEach((v, i) => { if (i > 0) ctx.lineTo(x(i), y(v)); });
    ctx.lineTo(x(data.length - 1), H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.moveTo(x(0), y(data[0]));
    data.forEach((v, i) => { if (i > 0) ctx.lineTo(x(i), y(v)); });
    ctx.stroke();

    // Danger threshold line
    if (danger !== undefined) {
      const dy = y(danger);
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#ff4444aa';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, dy);
      ctx.lineTo(W, dy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [data, color, danger, min, max]);

  const latest = data[data.length - 1] ?? 0;
  const isHigh = danger !== undefined && latest > danger;

  return (
    <div className="flex flex-col gap-1 flex-1 min-w-0">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono text-on-surface-variant/70">{label}</span>
        <span className={`text-xs font-bold font-mono ${isHigh ? 'text-red-400' : ''}`}
          style={{ color: isHigh ? '#ff4444' : color }}>
          {latest.toFixed(1)} <span className="opacity-60 text-[9px]">{unit}</span>
        </span>
      </div>
      <canvas ref={canvasRef} width={180} height={52} className="w-full rounded" style={{ background: '#060d1a' }} />
    </div>
  );
}

// ─── Simulated CCTV Feed with Bounding Boxes ──────────────────────────────────
// Background drawn once into an offscreen canvas; only bounding boxes + timestamp redrawn each tick
const BG_CANVAS = document.createElement('canvas');
BG_CANVAS.width = 520; BG_CANVAS.height = 292;
(function drawBackground() {
  const ctx = BG_CANVAS.getContext('2d');
  const W = BG_CANVAS.width, H = BG_CANVAS.height;
  ctx.fillStyle = '#1a2535'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#243040'; ctx.fillRect(0, H*0.55, W, H*0.45);
  ctx.fillStyle = '#1c2a3a';
  ctx.fillRect(60, H*0.25, 80, H*0.4);
  ctx.fillRect(280, H*0.3, 100, H*0.35);
  ctx.fillStyle = '#2d3f55';
  ctx.fillRect(0, H*0.45, W, 18);
  ctx.fillRect(0, H*0.52, W, 12);
  ctx.fillStyle = '#364a60'; ctx.fillRect(150, H*0.2, 20, H*0.35);
  // Scan lines
  ctx.globalAlpha = 0.03;
  for (let i = 0; i < H; i += 3) { ctx.fillStyle='#fff'; ctx.fillRect(0,i,W,1); }
  ctx.globalAlpha = 1;
})();

const CCTVFeed = memo(function CCTVFeed({ alertLevel }) {
  const canvasRef = useRef();
  const timeRef   = useRef(new Date());

  const [workers, setWorkers] = useState([
    { id: 1, x: 80, y: 160, w: 110, h: 180, label: 'Worker 1 – NO RESPIRATOR DETECTED', conf: 89, risk: true },
    { id: 2, x: 310, y: 140, w: 120, h: 190, label: 'Worker 2 – NO RESPIRATOR DETECTED', conf: 92, risk: true },
  ]);

  useEffect(() => {
    const jitter = setInterval(() => {
      timeRef.current = new Date();
      setWorkers(prev => prev.map(w => ({
        ...w,
        x: w.x + (Math.random() - 0.5) * 4,
        y: w.y + (Math.random() - 0.5) * 3,
      })));
    }, 1000); // slowed from 800ms
    return () => clearInterval(jitter);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;

    // Stamp pre-rendered background (no loops, single drawImage call)
    ctx.drawImage(BG_CANVAS, 0, 0);

    // Draw bounding boxes
    workers.forEach(w => {
      const color = w.risk ? '#ff3333' : '#00ff88';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      // Corner ticks
      const tick = 12;
      ctx.lineWidth = 3;
      [[w.x, w.y], [w.x + w.w, w.y], [w.x, w.y + w.h], [w.x + w.w, w.y + w.h]].forEach(([cx, cy]) => {
        const dx = cx === w.x ? 1 : -1;
        const dy = cy === w.y ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * tick, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + dy * tick); ctx.stroke();
      });

      // Label background
      ctx.fillStyle = color + 'cc';
      ctx.fillRect(w.x, w.y - 22, Math.min(w.w + 40, 250), 20);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`${w.label} (${w.conf}%)`, w.x + 4, w.y - 7);
    });

    // Timestamp
    const t = timeRef.current;
    const ts = `${t.toISOString().slice(0,10)} ${t.toTimeString().slice(0,8)} UTC`;
    ctx.fillStyle = '#ffcc0088'; ctx.fillRect(0, 0, 220, 22);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace';
    ctx.fillText(ts, 6, 15);
    // LIVE
    ctx.fillStyle = '#ff3333';
    ctx.beginPath(); ctx.arc(W-18, 12, 6, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px monospace';
    ctx.fillText('LIVE', W-50, 16);

  }, [workers]); // removed 'time' — use ref instead to avoid extra renders

  return (
    <div className="relative rounded-lg overflow-hidden border border-red-500/40" style={{ aspectRatio: '16/9' }}>
      <canvas ref={canvasRef} width={520} height={292} className="w-full h-full" />
    </div>
  );
});


// ─── Action Button ─────────────────────────────────────────────────────────────
function ActionButton({ icon, label, color, onClick, activated, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border font-display text-xs font-bold tracking-wider transition-all duration-300 ${
        activated
          ? 'opacity-50 cursor-not-allowed'
          : `hover:scale-[1.02] active:scale-95`
      }`}
      style={{
        borderColor: color + '60',
        background: activated ? color + '15' : color + '20',
        color: activated ? color + '88' : color,
        boxShadow: activated ? 'none' : `0 0 15px ${color}22`,
      }}
    >
      <span className="material-symbols-outlined text-base">{icon}</span>
      {activated ? `✓ ${label}` : label}
    </button>
  );
}

// ─── Main Alerts Page ─────────────────────────────────────────────────────────
export default function AlertsPage({ sensors }) {
  const gas = sensors?.find(s => s.name === 'gasLevel')?.value ?? 65;
  const temp = sensors?.find(s => s.name === 'temperature')?.value ?? 78;

  const isCritical = gas > 60 || temp > 70;

  // Rolling telemetry buffers
  const [h2sHistory, setH2sHistory] = useState(() => Array.from({ length: 30 }, (_, i) => 20 + Math.sin(i * 0.4) * 8));
  const [methaneHistory, setMethaneHistory] = useState(() => Array.from({ length: 30 }, (_, i) => 0.8 + Math.sin(i * 0.3) * 0.3));
  const [o2History, setO2History] = useState(() => Array.from({ length: 30 }, (_, i) => 20.9 - Math.abs(Math.sin(i * 0.2)) * 2));
  const [timeLabels, setTimeLabels] = useState(() => {
    const now = new Date();
    return Array.from({ length: 30 }, (_, i) => {
      const d = new Date(now.getTime() - (29 - i) * 3000);
      return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
    });
  });

  const [activatedActions, setActivatedActions] = useState({});
  const [aiTyping, setAiTyping] = useState(true);
  const [aiText, setAiText] = useState('');

  const fullAiText = `Based on real-time sensor data and visual confirmation, a critical violation of OISD-STD-105 (Work Permit System) and OISO-GDN-206 (Management of Change) is detected due to unauthorized hot work in a hazardous area with gas leakage.\n\nImmediate action is required to prevent escalation.`;

  // Typewriter effect for AI analysis
  useEffect(() => {
    if (!isCritical) { setAiTyping(false); setAiText(fullAiText); return; }
    setAiText('');
    setAiTyping(true);
    let i = 0;
    const t = setInterval(() => {
      setAiText(fullAiText.slice(0, i));
      i++;
      if (i > fullAiText.length) { clearInterval(t); setAiTyping(false); }
    }, 20);
    return () => clearInterval(t);
  }, [isCritical]);

  // Store latest gas in a ref so the interval reads it without being a dep
  const gasRef = useRef(gas);
  useEffect(() => { gasRef.current = gas; }, [gas]);

  // Live telemetry feed — stable interval, no deps that reset it
  useEffect(() => {
    const tick = setInterval(() => {
      const curGas = gasRef.current;
      const newGas     = Math.max(0,  Math.min(200, curGas + (Math.random() - 0.4) * 8));
      const newMethane = Math.max(0,  Math.min(5,   0.8 + (Math.random() - 0.4) * 0.2));
      const newO2      = Math.max(15, Math.min(21,  20.9 - (Math.random() * 2)));
      setH2sHistory(p    => [...p.slice(1), newGas]);
      setMethaneHistory(p => [...p.slice(1), newMethane]);
      setO2History(p     => [...p.slice(1), newO2]);
      setTimeLabels(p    => {
        const now = new Date();
        return [...p.slice(1), `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}:${now.getSeconds().toString().padStart(2,'0')}`];
      });
    }, 2000); // slowed from 1500ms
    return () => clearInterval(tick);
  }, []); // empty deps — never restarted

  const handleAction = (key) => {
    setActivatedActions(p => ({ ...p, [key]: true }));
  };

  const latestH2s = h2sHistory[h2sHistory.length - 1] ?? gas;

  const recommendations = [
    'Revoke Hot Work Permit immediately.',
    'Initiate Lockout/Tagout (LOTO) procedure for Pipeline 3.',
    'Broadcast site-wide evacuation alert.',
  ];

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-background text-on-surface p-4 gap-4">

      {/* Page Header */}
      <div className="flex items-center gap-3">
        <span className="material-symbols-outlined text-2xl text-red-400 animate-pulse">emergency</span>
        <div>
          <h1 className="font-display text-lg font-bold tracking-wide text-on-surface">Incident Response Center</h1>
          <p className="text-xs text-on-surface-variant">Real-time critical incident monitoring · Agentic AI compliance engine</p>
        </div>
        <div className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded-full border border-red-500/40 bg-red-500/10">
          <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse inline-block" />
          <span className="text-xs font-mono font-bold text-red-400 tracking-wider">
            {isCritical ? 'CRITICAL INCIDENT ACTIVE' : 'MONITORING · NO INCIDENTS'}
          </span>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-2 gap-4 flex-1">

        {/* ── LEFT PANEL: Incident Details ─────────────────────────────────── */}
        <div className="flex flex-col gap-3">
          <div className="glass-panel rounded-xl border border-red-500/30 bg-red-500/5 p-3">
            <div className="flex items-center gap-2 mb-3">
              <span className="material-symbols-outlined text-red-400 text-lg">crisis_alert</span>
              <span className="font-display text-sm font-bold text-red-400 tracking-wider">
                THE INCIDENT: Critical Alert – Gas Leak &amp; Worker Risk
              </span>
            </div>

            {/* High-speed Telemetry */}
            <div className="mb-3">
              <span className="text-[10px] font-mono font-semibold text-on-surface-variant/70 tracking-widest uppercase">High-speed Telemetry</span>
              <div className="flex gap-3 mt-2">
                <SparklineChart label="H2S Levels" unit="ppm" data={h2sHistory} color="#ff4444" danger={100} min={0} max={200} />
                <SparklineChart label="Methane" unit="LEL" data={methaneHistory} color="#ffaa00" danger={1.0} min={0} max={3} />
                <SparklineChart label="O2" unit="%" data={o2History} color="#00aaff" danger={19.5} min={15} max={21} />
              </div>
            </div>

            {/* YOLOv5 CCTV Feed */}
            <div className="mb-3">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="material-symbols-outlined text-yellow-400 text-sm">videocam</span>
                <span className="text-[10px] font-mono font-semibold text-on-surface-variant/70 tracking-widest uppercase">YOLOv5 CCTV Feed</span>
              </div>
              <CCTVFeed alertLevel={isCritical ? 'critical' : 'normal'} />
            </div>

            {/* Active Permit Details */}
            <div className="bg-background/40 rounded-lg border border-white/5 p-3">
              <div className="flex items-center gap-2 mb-2">
                <span className="material-symbols-outlined text-yellow-400 text-sm">description</span>
                <span className="font-display text-xs font-bold text-on-surface tracking-wide">Active Permit Details (Permit #IN-2024-5A)</span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[11px] font-mono">
                {[
                  ['Type', 'Hot Work – Welding'],
                  ['Location', 'Zone 4, Unit B, Pipeline 3'],
                  ['Workers', '2 (Rajesh K., Amit S.)'],
                  ['Start Time', '14:00'],
                  ['Risk Level', <span className="text-red-400 font-bold">CRITICAL</span>],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <span className="text-on-surface-variant/60">{k}:</span>
                    <span className="text-on-surface">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT PANEL: Agentic AI Action ───────────────────────────────── */}
        <div className="flex flex-col gap-3">
          <div className="glass-panel rounded-xl border border-blue-500/30 bg-blue-500/5 p-3 flex flex-col gap-3 flex-1">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-blue-400 text-lg">smart_toy</span>
              <span className="font-display text-sm font-bold text-blue-300 tracking-wider">
                The Agentic Action: AI Compliance Report &amp; Recommendations
              </span>
            </div>

            {/* AI Analysis Box */}
            <div className="bg-background/50 rounded-lg border border-blue-400/20 p-4 flex flex-col gap-3 flex-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                <span className="font-display text-xs font-bold text-blue-300 tracking-wider">
                  AI Analysis: OISD Regulation Violation Detected
                </span>
              </div>

              <p className="text-xs text-on-surface leading-relaxed whitespace-pre-line">
                {aiText}
                {aiTyping && <span className="inline-block w-1 h-3 bg-blue-400 animate-pulse ml-0.5 align-middle" />}
              </p>

              {/* Recommended Actions */}
              {!aiTyping && (
                <div className="flex flex-col gap-2 animate-fadeIn">
                  <p className="text-xs font-semibold text-on-surface">Recommended Actions:</p>
                  {recommendations.map((rec, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-on-surface/80">
                      <span className="w-4 h-4 rounded-full border border-blue-400/40 text-blue-400 text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      {rec}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Regulation References */}
            <div className="flex gap-2">
              {['OISD-STD-105', 'OISO-GDN-206', 'HSE-WP-2024'].map(ref => (
                <span key={ref} className="text-[9px] font-mono border border-blue-400/20 bg-blue-400/10 text-blue-300/70 px-2 py-0.5 rounded-full">
                  {ref}
                </span>
              ))}
            </div>

            {/* Action Buttons Grid */}
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-2">
                <ActionButton icon="gavel" label="REVOKE PERMIT" color="#ff4444"
                  activated={activatedActions.permit} onClick={() => handleAction('permit')} />
                <ActionButton icon="lock" label="INITIATE LOTO" color="#ff8800"
                  activated={activatedActions.loto} onClick={() => handleAction('loto')} />
                <ActionButton icon="campaign" label="BROADCAST EVACUATION" color="#ffcc00"
                  activated={activatedActions.evac} onClick={() => handleAction('evac')} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ActionButton icon="check_circle" label="ACKNOWLEDGE INCIDENT" color="#00aaff"
                  activated={activatedActions.ack} onClick={() => handleAction('ack')} />
                <ActionButton icon="escalator_warning" label="ESCALATE TO REGIONAL COMMAND" color="#aa55ff"
                  activated={activatedActions.escalate} onClick={() => handleAction('escalate')} />
              </div>
            </div>

            {/* Action Log */}
            {Object.keys(activatedActions).length > 0 && (
              <div className="bg-background/40 rounded-lg border border-white/5 p-3">
                <span className="text-[10px] font-mono font-semibold text-on-surface-variant/60 tracking-widest uppercase">Action Log</span>
                <div className="flex flex-col gap-1 mt-2">
                  {Object.keys(activatedActions).map((k, i) => {
                    const labels = { permit: 'Permit Revoked', loto: 'LOTO Initiated', evac: 'Evacuation Broadcast', ack: 'Incident Acknowledged', escalate: 'Escalated to Regional Command' };
                    return (
                      <div key={k} className="flex items-center gap-2 text-[11px] font-mono text-green-400">
                        <span className="material-symbols-outlined text-sm">check_circle</span>
                        {new Date().toTimeString().slice(0, 8)} · {labels[k]}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
