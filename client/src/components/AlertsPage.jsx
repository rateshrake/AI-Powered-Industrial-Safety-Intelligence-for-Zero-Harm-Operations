// src/components/AlertsPage.jsx
// Autonomous Response Center – Agentic AI Execution & Audit Center
import React, { useState, useEffect, useRef, memo } from 'react';

// ─── Real-time Sparkline Chart (Modified for T-0 Line and Spike) ──────────────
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

    // T-0 Vertical Line (midpoint)
    const midX = W / 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(midX, 0);
    ctx.lineTo(midX, H);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // T-0 Label
    ctx.fillStyle = '#ffffff';
    ctx.font = '9px monospace';
    ctx.fillText('T-0: Compound Threshold Breached', midX + 4, 10);

  }, [data, color, danger, min, max]);

  const latest = data[data.length - 1] ?? 0;
  const isHigh = danger !== undefined && latest > danger;

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono text-on-surface-variant/70">{label}</span>
        <span className={`text-xs font-bold font-mono ${isHigh ? 'text-red-400' : ''}`}
          style={{ color: isHigh ? '#ff4444' : color }}>
          {latest.toFixed(1)} <span className="opacity-60 text-[9px]">{unit}</span>
        </span>
      </div>
      <canvas ref={canvasRef} width={280} height={70} className="w-full rounded border border-white/5" style={{ background: '#060d1a' }} />
    </div>
  );
}

// ─── Single CCTV Feed with YOLO & Minimap ──────────────────────────────────────
const CCTVFeed = memo(function CCTVFeed({ videoSrc, label }) {
  const canvasRef = useRef();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;

    // Draw loop for timestamp
    const drawUI = () => {
      ctx.clearRect(0, 0, W, H);
      
      // Static YOLOv5 Bounding Box
      const bx = W/2 - 40, by = H/2 - 60, bw = 80, bh = 140;
      const color = '#ff3333';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bh);

      // Corner ticks
      const tick = 12;
      ctx.lineWidth = 3;
      [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]].forEach(([cx, cy]) => {
        const dx = cx === bx ? 1 : -1;
        const dy = cy === by ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * tick, cy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + dy * tick); ctx.stroke();
      });

      // Label background
      ctx.fillStyle = color + 'cc';
      ctx.fillRect(bx, by - 22, bw + 60, 20);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`Worker - NO PPE (98%)`, bx + 4, by - 7);

      // Timestamp
      const t = new Date();
      const ts = `${t.toISOString().slice(0,10)} ${t.toTimeString().slice(0,8)} UTC`;
      ctx.fillStyle = '#ffcc0088'; ctx.fillRect(0, 0, 220, 22);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace';
      ctx.fillText(ts, 6, 15);

      if (label) {
        ctx.fillStyle = '#000000aa'; ctx.fillRect(0, H - 24, W, 24);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace';
        ctx.fillText(label, 10, H - 8);
      }

      // LIVE indicator
      ctx.fillStyle = '#ff3333';
      ctx.beginPath(); ctx.arc(W-18, 12, 6, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px monospace';
      ctx.fillText('LIVE', W-50, 16);
      
      // Minimap in top right corner
      const mapX = W - 110, mapY = 30, mapW = 100, mapH = 70;
      ctx.fillStyle = '#0a1628aa';
      ctx.fillRect(mapX, mapY, mapW, mapH);
      ctx.strokeStyle = '#00d4ff55';
      ctx.lineWidth = 1;
      ctx.strokeRect(mapX, mapY, mapW, mapH);
      // Floorplan lines
      ctx.beginPath(); ctx.moveTo(mapX + 20, mapY + 20); ctx.lineTo(mapX + 80, mapY + 20); ctx.lineTo(mapX + 80, mapY + 50); ctx.stroke();
      ctx.beginPath(); ctx.arc(mapX + 50, mapY + 40, 15, 0, Math.PI*2); ctx.stroke();
      // Red dot for camera
      ctx.fillStyle = '#ff3333';
      ctx.beginPath(); ctx.arc(mapX + 60, mapY + 20, 4, 0, Math.PI*2); ctx.fill();
      // Field of view cone
      ctx.fillStyle = '#ff333333';
      ctx.beginPath(); ctx.moveTo(mapX + 60, mapY + 20); ctx.lineTo(mapX + 40, mapY + 50); ctx.lineTo(mapX + 80, mapY + 50); ctx.closePath(); ctx.fill();
    };
    
    drawUI();
    const interval = setInterval(drawUI, 1000);
    return () => clearInterval(interval);
  }, [label]);

  return (
    <div className="relative rounded-lg overflow-hidden border border-red-500/40 w-full" style={{ aspectRatio: '16/9' }}>
      {videoSrc ? (
        <video autoPlay loop muted playsInline src={videoSrc} className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 bg-slate-900" />
      )}
      <canvas ref={canvasRef} width={640} height={360} className="absolute inset-0 w-full h-full pointer-events-none" />
    </div>
  );
});

// ─── Main Alerts Page ─────────────────────────────────────────────────────────
export default function AlertsPage() {
  
  // Create spiked data for the "T-0" visualization (30 points total)
  // Data spikes drastically in the second half (indices 15-29)
  const h2sData = Array.from({ length: 30 }, (_, i) => {
    return i < 15 ? 4 + Math.random() : 45 + Math.random() * 10;
  });
  
  const methaneData = Array.from({ length: 30 }, (_, i) => {
    return i < 15 ? 0.8 + Math.random() * 0.1 : 2.5 + Math.random() * 0.5;
  });
  
  const o2Data = Array.from({ length: 30 }, (_, i) => {
    return i < 15 ? 20.9 : 17.2 + Math.random() * 0.5;
  });

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-background text-on-surface">
      
      {/* 🚨 ACTIVE INCIDENT MANAGEMENT BANNER 🚨 */}
      <div className="w-full bg-red-600/90 py-2 px-4 flex items-center justify-center gap-3 animate-pulse border-b border-red-400">
        <span className="material-symbols-outlined text-white text-lg flex-shrink-0">warning</span>
        <span className="text-white font-display font-bold text-sm tracking-widest whitespace-nowrap overflow-hidden text-ellipsis flex-shrink-1">
          ACTIVE INCIDENT MANAGEMENT [Node 4] | T-Plus: 00:04:12 since autonomous intervention
        </span>
        <span className="material-symbols-outlined text-white text-lg flex-shrink-0">warning</span>
      </div>

      <div className="flex-1 p-5 grid grid-cols-2 gap-6">

        {/* ── LEFT COLUMN: The Incident Evidence ─────────────────────────────────── */}
        <div className="flex flex-col gap-4">
          <div className="glass-panel rounded-xl border border-red-500/30 bg-red-500/5 p-4 flex flex-col gap-4">
            
            <div className="flex items-center gap-2 border-b border-red-500/20 pb-2">
              <span className="material-symbols-outlined text-red-400 text-lg">policy</span>
              <span className="font-display text-sm font-bold text-red-400 tracking-wider">
                INCIDENT EVIDENCE: Sensor & Vision Fusion
              </span>
            </div>

            {/* High-speed Telemetry with T-0 Line */}
            <div>
              <span className="text-[10px] font-mono font-semibold text-on-surface-variant/70 tracking-widest uppercase mb-2 block">Telemetry Sync</span>
              <div className="flex flex-col gap-2">
                <SparklineChart label="H2S Levels" unit="ppm" data={h2sData} color="#ff4444" danger={20} min={0} max={60} />
                <SparklineChart label="Methane" unit="LEL" data={methaneData} color="#ffaa00" danger={1.0} min={0} max={4} />
                <SparklineChart label="O2" unit="%" data={o2Data} color="#00aaff" danger={19.5} min={15} max={21} />
              </div>
            </div>

            {/* Single Large CCTV Feed with YOLO & Minimap */}
            <div>
              <span className="text-[10px] font-mono font-semibold text-on-surface-variant/70 tracking-widest uppercase mb-2 block">Vision Evidence (CAM 1 - Unit B)</span>
              <CCTVFeed videoSrc="/footage/Authentic_CCTV_security_camera.mp4" label="CAM 1 (Unit B)" />
            </div>

            {/* Active Permit Details with Massive Revoked Badge */}
            <div className="relative bg-background/40 rounded-lg border border-red-500/30 p-4 mt-2 overflow-hidden">
              <div className="flex items-center gap-2 mb-2 z-10 relative">
                <span className="material-symbols-outlined text-red-400 text-sm">description</span>
                <span className="font-display text-xs font-bold text-on-surface tracking-wide">Active Permit Details (Permit #IN-2024-5A)</span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[11px] font-mono z-10 relative">
                {[
                  ['Type', 'Hot Work – Welding'],
                  ['Location', 'Zone 4, Unit B, Pipeline 3'],
                  ['Workers', '2 (Rajesh K., Amit S.)'],
                  ['Start Time', '14:00'],
                  ['Risk Level', <span className="text-red-400 font-bold">CRITICAL</span>],
                ].map(([k, v], i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-on-surface-variant/60">{k}:</span>
                    <span className="text-on-surface">{v}</span>
                  </div>
                ))}
              </div>
              
              {/* AUTONOMOUSLY REVOKED STAMP */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div className="border-4 border-red-600 text-red-600 font-bold font-display text-lg tracking-widest px-4 py-1 -rotate-12 bg-red-950/40 backdrop-blur-[2px] shadow-[0_0_15px_rgba(255,0,0,0.5)] opacity-60 translate-y-2">
                  [AUTONOMOUSLY REVOKED @ 14:36:01]
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* ── RIGHT COLUMN: Agentic Execution & Compliance ─────────────────────────── */}
        <div className="flex flex-col gap-4">
          <div className="glass-panel rounded-xl border border-primary/30 bg-primary/5 p-4 flex flex-col gap-5 flex-1">
            
            <div className="flex items-center gap-2 border-b border-primary/20 pb-2">
              <span className="material-symbols-outlined text-primary text-lg">smart_toy</span>
              <span className="font-display text-sm font-bold text-primary tracking-wider">
                AGENTIC EXECUTION & COMPLIANCE
              </span>
            </div>

            {/* Section 1: Autonomous Execution Log */}
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-mono font-semibold text-primary/80 tracking-widest uppercase">Autonomous Execution Log</span>
              <div className="bg-[#030812] border border-white/10 rounded-lg p-3 font-mono text-[10px] flex flex-col gap-2 text-green-400 shadow-[inset_0_0_10px_rgba(0,0,0,0.5)] h-32 overflow-y-auto">
                <div className="animate-fadeIn" style={{ animationDelay: '0ms' }}>
                  <span className="text-white/50">[T+0.01s]</span> <span className="text-cyan-400">REFLEX:</span> H2S &gt; 20ppm. Triggering hardware LOTO on Valve 3... <span className="text-green-500 font-bold">SUCCESS</span>
                </div>
                <div className="animate-fadeIn" style={{ animationDelay: '300ms', animationFillMode: 'both' }}>
                  <span className="text-white/50">[T+1.20s]</span> <span className="text-purple-400">AGENT 2:</span> Cross-referencing active permits... Hot Work Permit #IN-2024-5A identified in hazard zone.
                </div>
                <div className="animate-fadeIn" style={{ animationDelay: '800ms', animationFillMode: 'both' }}>
                  <span className="text-white/50">[T+1.45s]</span> <span className="text-purple-400">AGENT 2:</span> Autonomous revocation of Permit #IN-2024-5A executed.
                </div>
                <div className="animate-fadeIn" style={{ animationDelay: '1200ms', animationFillMode: 'both' }}>
                  <span className="text-white/50">[T+1.50s]</span> <span className="text-cyan-400">SYSTEM:</span> Local alarm sounded in Unit B. Commencing evidence archival...
                </div>
              </div>
            </div>

            {/* Section 2: OISD Compliance Audit */}
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-mono font-semibold text-primary/80 tracking-widest uppercase">Regulatory Audit Generation</span>
              <div className="bg-primary/10 border border-primary/30 rounded-lg p-3 flex gap-3 items-start">
                <span className="material-symbols-outlined text-primary text-xl">fact_check</span>
                <p className="text-xs text-primary/90 font-mono leading-relaxed">
                  Incident neutralized. Automated logging confirms prevention of OISD-STD-105 (Hot Work in LEL environment) violation. Digital trail secured on immutable ledger.
                </p>
              </div>
            </div>

            {/* Section 3: The ROI Calculator */}
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-mono font-semibold text-primary/80 tracking-widest uppercase">Business Impact (ROI)</span>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 flex flex-col justify-center items-center">
                   <span className="text-[10px] text-yellow-500/80 font-mono mb-1">Potential Downtime Prevented</span>
                   <span className="text-2xl font-bold font-display text-yellow-500">72 Hours</span>
                </div>
                <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 flex flex-col justify-center items-center">
                   <span className="text-[10px] text-green-500/80 font-mono mb-1">Capital Saved</span>
                   <span className="text-2xl font-bold font-display text-green-500">$1.2M <span className="text-sm">(₹10 Cr)</span></span>
                </div>
              </div>
            </div>

            <div className="flex-1" /> {/* Spacer */}

            {/* Section 4: Human-in-the-Loop Controls */}
            <div className="flex flex-col gap-3 border-t border-primary/20 pt-4 mt-2">
              <span className="text-[10px] font-mono font-semibold text-on-surface-variant/70 tracking-widest uppercase text-center">Human-in-the-Loop Controls</span>
              
              <button className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-display font-bold text-sm py-3 rounded-lg shadow-[0_0_15px_rgba(255,204,0,0.3)] transition-all hover:scale-[1.02]">
                <span className="material-symbols-outlined text-lg">campaign</span>
                AUTHORIZE SITE-WIDE EVACUATION
              </button>
              
              <div className="grid grid-cols-2 gap-3">
                <button className="flex items-center justify-center gap-2 border border-blue-400 text-blue-400 hover:bg-blue-400/10 font-display font-bold text-xs py-3 rounded-lg transition-all">
                  <span className="material-symbols-outlined text-base">picture_as_pdf</span>
                  EXPORT OISD REPORT (PDF)
                </button>
                
                <button className="flex items-center justify-center gap-2 border border-green-400 text-green-400 hover:bg-green-400/10 font-display font-bold text-xs py-3 rounded-lg transition-all">
                  <span className="material-symbols-outlined text-base">done_all</span>
                  ACKNOWLEDGE & STAND DOWN
                </button>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
