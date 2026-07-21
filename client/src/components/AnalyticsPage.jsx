import React, { useState, useEffect, useRef, memo } from 'react';

// ─── Predictive KPI Card ─────────────────────────────────────────────────────────
const PredictiveKpiCard = memo(function PredictiveKpiCard({ icon, label, value, subtitle, color }) {
  return (
    <div className="glass-panel rounded-xl p-4 flex flex-col gap-2 border border-white/5">
      <div className="flex items-center justify-between">
        <span className="material-symbols-outlined text-xl" style={{ color }}>{icon}</span>
      </div>
      <div className="text-2xl font-display font-bold" style={{ color }}>
        {value}
      </div>
      <div className="text-xs font-semibold text-on-surface-variant">{label}</div>
      <div className="text-[10px] text-on-surface-variant/70 italic mt-1">{subtitle}</div>
    </div>
  );
});

// ─── Main Analytics Page ──────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const [forecastTime, setForecastTime] = useState(0); // 0 to 8 hours
  const [ragQuery, setRagQuery] = useState('What are the LOTO requirements before maintenance in Zone 1?');
  const [showToast, setShowToast] = useState(false);
  
  // Handlers
  const handleSliderChange = (e) => {
    setForecastTime(Number(e.target.value));
  };

  const handleApplyRule = () => {
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const isOverlap = forecastTime >= 4 && forecastTime <= 5; // e.g. at +4.5 hours (18:30)

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-background text-on-surface p-5 gap-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide">Illustrative Projected ROI (assumptions in appendix)</h1>
          <p className="text-xs text-on-surface-variant mt-0.5">AI-powered spatial risk analysis and operational forecasting</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-on-surface-variant/60 border border-white/5 px-3 py-1.5 rounded-lg">
          <span className="material-symbols-outlined text-sm">schedule</span>
          {new Date().toUTCString().slice(0, 25)} UTC
        </div>
      </div>

      {/* KPI Cards (Hackathon Winning Metrics) */}
      <div className="grid grid-cols-4 gap-3">
        <PredictiveKpiCard icon="update" label="Prediction Lead Time (Average)" value="+2.4 Hours" subtitle="Time advanced before incident threshold." color="#00ff88" />
        <PredictiveKpiCard icon="troubleshoot" label="False Negative Rate" value="< 0.01%" subtitle="AI vs Single-Sensor Baseline." color="#00d4ff" />
        <PredictiveKpiCard icon="fact_check" label="Compliance Coverage" value="100%" subtitle="OISD / Factory Act Monitored." color="#a78bfa" />
        <PredictiveKpiCard icon="payments" label="Est. Downtime Prevented (YTD)" value="142 Hours" subtitle="ROI: $1.2M Saved." color="#ffaa00" />
      </div>

      {/* Main Centerpiece: Predictive Geospatial Forecast */}
      <div className="glass-panel rounded-xl border border-white/5 flex flex-col overflow-hidden" style={{ minHeight: 400 }}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <span className="font-display text-xs font-semibold tracking-wider">Predictive Geospatial Forecast</span>
          <span className="text-xs font-mono text-on-surface-variant/60">
            Simulated Time: +{forecastTime} Hrs ({(14 + Math.floor(forecastTime)) % 24}:{forecastTime % 1 !== 0 ? '30' : '00'})
          </span>
        </div>
        
        {/* CAD Blueprint Area */}
        <div className="relative flex-1 bg-[#050a12] overflow-hidden" style={{ backgroundImage: 'radial-gradient(circle at center, #0a1628 0%, #030c18 100%)' }}>
           {/* Blueprint Grid Lines */}
           <div className="absolute inset-0" style={{
              backgroundImage: `linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px)`,
              backgroundSize: '40px 40px'
           }} />
           
           {/* Factory Outlines & Architectural Blueprint SVG */}
           <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
             {/* Faint Architectural Background Vector */}
             <g stroke="rgba(0, 212, 255, 0.15)" strokeWidth="0.2" fill="none">
               <path d="M 5 5 H 95 V 95 H 5 Z M 30 5 V 40 H 5 M 60 5 V 95 M 5 70 H 60 M 30 70 V 95 M 60 50 H 95 M 80 50 V 95" />
               <path d="M 10 10 H 25 V 25 H 10 Z M 40 10 H 50 V 20 H 40 Z M 70 10 H 85 V 30 H 70 Z M 15 50 H 25 V 60 H 15 Z" strokeDasharray="1,1" />
               <circle cx="75" cy="75" r="10" />
               <circle cx="75" cy="75" r="8" />
             </g>

             {/* Reactor B */}
             <rect x="60" y="30" width="20" height="30" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.5" />
             <text x="70" y="45" fill="rgba(255,255,255,0.4)" fontSize="3" textAnchor="middle" fontFamily="monospace">Reactor B</text>
             
             {/* Zone D */}
             <rect x="20" y="50" width="30" height="40" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="0.5" strokeDasharray="2,2" />
             <text x="35" y="70" fill="rgba(255,255,255,0.3)" fontSize="3" textAnchor="middle" fontFamily="monospace">Zone D</text>
             
             {/* Shift Path - Dotted Line */}
             <path d="M 20 80 Q 50 80 65 50" fill="none" stroke="rgba(0, 212, 255, 0.6)" strokeWidth="0.5" strokeDasharray="1,1" />
             
             {/* Animated Crew Marker (Moves along path based on forecastTime) */}
             {/* Path approx: x goes 20->65 (span 45), y goes 80->50 (span -30) */}
             <g style={{ transform: `translate(${(45 * (forecastTime/8))}px, ${-(30 * (forecastTime/8))}px)`, transition: 'transform 0.3s ease' }}>
                <circle cx="20" cy="80" r="1.5" fill="#00ff88" />
                {/* Clean Tooltip Box for text */}
                <rect x="7" y="73" width="26" height="4" fill="rgba(0,0,0,0.8)" stroke="#00ff88" strokeWidth="0.2" rx="1" />
                <text x="20" y="76" fill="#00ff88" fontSize="2.5" fontFamily="monospace" textAnchor="middle">Night Shift Crew</text>
             </g>

             {/* Hazard Plume at Reactor B - expands and becomes a multi-colored cloud with forecastTime */}
             <circle cx="70" cy="45" r={5 + forecastTime * 2.5} 
                     fill={`url(#plumeGradient)`} 
                     style={{ opacity: forecastTime >= 4 ? 0.8 : 0.4, transition: 'all 0.4s ease' }} />
             
             <defs>
               <radialGradient id="plumeGradient" cx="50%" cy="50%" r="50%">
                 {forecastTime >= 4 ? (
                   <>
                     <stop offset="0%" stopColor="rgba(255, 51, 51, 0.9)" />
                     <stop offset="40%" stopColor="rgba(255, 170, 0, 0.7)" />
                     <stop offset="70%" stopColor="rgba(0, 255, 136, 0.3)" />
                     <stop offset="100%" stopColor="transparent" />
                   </>
                 ) : (
                   <>
                     <stop offset="0%" stopColor="rgba(255, 170, 0, 0.8)" />
                     <stop offset="60%" stopColor="rgba(255, 170, 0, 0.3)" />
                     <stop offset="100%" stopColor="transparent" />
                   </>
                 )}
               </radialGradient>
               <style>
                 {`
                   @keyframes fadeInOut {
                     0% { opacity: 0; transform: translate(-50%, -40%); }
                     10% { opacity: 1; transform: translate(-50%, -50%); }
                     90% { opacity: 1; transform: translate(-50%, -50%); }
                     100% { opacity: 0; transform: translate(-50%, -60%); }
                   }
                   .animate-fadeInOut {
                     animation: fadeInOut 3s ease-in-out forwards;
                   }
                 `}
               </style>
             </defs>

             {/* Risk Intersection Pulse */}
             {isOverlap && (
               <g className="animate-pulse" style={{ animationDuration: '1s' }}>
                 <circle cx="65" cy="50" r="4" fill="none" stroke="#ffcc00" strokeWidth="0.5" />
                 <circle cx="65" cy="50" r="1.5" fill="#ffaa00" />
                 <rect x="45" y="55" width="40" height="4" fill="rgba(0,0,0,0.9)" stroke="#ffaa00" strokeWidth="0.3" rx="1"/>
                 <text x="65" y="58" fill="#ffcc00" fontSize="2.5" textAnchor="middle" fontFamily="monospace" fontWeight="bold">PREDICTED COMPOUND RISK @ 18:30</text>
               </g>
             )}
           </svg>
        </div>

        {/* Timeline Slider */}
        <div className="px-6 py-4 border-t border-white/5 bg-white/5 flex flex-col gap-2">
          <div className="flex justify-between text-[10px] font-mono text-on-surface-variant/80">
            <span>[Now] 14:00</span>
            <span>[+2 Hrs] 16:00</span>
            <span>[+4 Hrs] 18:00</span>
            <span>[+6 Hrs] 20:00</span>
            <span>[+8 Hrs] 22:00</span>
          </div>
          <input 
            type="range" min="0" max="8" step="0.5" 
            value={forecastTime} onChange={handleSliderChange}
            className="w-full accent-primary h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
          />
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-2 gap-4">
        
        {/* Bottom Left: Incident Pattern Intelligence */}
        <div className="glass-panel rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-lg">psychology</span>
            <span className="font-display text-sm font-semibold text-primary tracking-wider">Historical Pattern & Compliance Auditor (Agent 4)</span>
          </div>
          
          <div className="grid grid-cols-2 gap-6 h-full mt-2">
            <div className="flex flex-col gap-3 border-r border-white/10 pr-4">
              <div className="flex gap-2">
                <input type="text" value={ragQuery}
                  onChange={e => setRagQuery(e.target.value)}
                  placeholder="Search historical compliance gaps..."
                  className="flex-1 bg-background/60 border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-on-surface placeholder:text-on-surface-variant/40 outline-none focus:border-primary/50 transition-colors"
                />
                <button className="px-3 py-1.5 bg-primary/20 border border-primary/30 text-primary rounded-lg text-xs font-display font-semibold hover:bg-primary/30 transition-all flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">search</span>
                </button>
              </div>
              {/* Typewriter text block */}
              <div className="bg-black/30 border border-white/5 rounded-lg p-3 flex-1 overflow-hidden relative">
                <div className="text-[11px] font-mono text-primary/90 leading-relaxed overflow-hidden whitespace-nowrap" 
                     style={{ borderRight: '2px solid #00d4ff', animation: 'typing 2s steps(40, end), blink-caret .75s step-end infinite' }}>
                  Analysis of 15 incident logs reveals:<br/><br/>
                  80% of near-misses in Zone D occur during the<br/>overlap of 'Ventilation Maintenance' and<br/>'Shift Change'.
                </div>
                <style>{`
                  @keyframes typing { from { max-width: 0 } to { max-width: 100% } }
                  @keyframes blink-caret { from, to { border-color: transparent } 50% { border-color: #00d4ff; } }
                `}</style>
              </div>
            </div>
            
            <div className="flex flex-col gap-3 pl-2">
              <div className="font-display text-xs font-semibold tracking-wider text-on-surface">Regulatory Gaps Detected</div>
              <div className="flex flex-col gap-2 relative">
                <div className="flex items-start gap-2 bg-error/10 border border-error/30 p-2 rounded-lg">
                   <span className="text-error text-xs">❌</span>
                   <p className="text-[10px] text-error/90 font-mono">OISD-105 Gap: Hot work permits are currently authorized during scheduled venting.</p>
                </div>
                <div className="flex items-start gap-2 bg-primary/10 border border-primary/30 p-2 rounded-lg mt-1 relative">
                   <span className="text-primary text-xs">✅</span>
                   <div className="flex flex-col gap-2 w-full">
                     <p className="text-[10px] text-primary/90 font-mono">AI Recommendation: Auto-lock permit issuance in Zone D between 14:00-16:00.</p>
                     <button onClick={handleApplyRule} className="bg-primary text-background font-bold text-[10px] py-1 px-2 rounded w-fit hover:bg-primary/80 transition-colors">APPLY RULE</button>
                   </div>
                   
                   {/* Toast Notification */}
                   {showToast && (
                     <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-green-500 text-black font-mono font-bold text-[10px] px-3 py-1.5 rounded whitespace-nowrap shadow-[0_0_15px_rgba(0,255,0,0.5)] z-20 animate-fadeInOut">
                       ✓ Success: Rule Updated in Enterprise DB
                     </div>
                   )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Right: Operational Schedule Matrix */}
        <div className="glass-panel rounded-xl border border-white/5 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-semibold tracking-wider">Operational Schedule Matrix</span>
            <span className="text-xs font-mono text-primary border border-primary/20 px-2 py-0.5 rounded-full bg-primary/5">Predictive View</span>
          </div>
          
          {/* Changed timescale to 12:00 - 18:00 (6 hours instead of 10) to widen bars */}
          <div className="relative flex-1 mt-2 flex flex-col gap-5 pt-3">
            
            {/* Swimlane 1 */}
            <div className="relative h-8 border-l border-white/10 pl-2">
               <div className="text-[9px] font-mono text-on-surface-variant/60 absolute -left-2 -top-4">Maintenance Permits</div>
               <div className="absolute h-full rounded bg-yellow-500/20 border border-yellow-500/50 flex items-center px-2" style={{ left: '33.3%', width: '66.6%' }}>
                  <span className="text-[9px] text-yellow-500 font-mono">Welding (Zone B) [14:00-18:00]</span>
               </div>
            </div>
            
            {/* Swimlane 2 */}
            <div className="relative h-8 border-l border-white/10 pl-2">
               <div className="text-[9px] font-mono text-on-surface-variant/60 absolute -left-2 -top-4">Process Events</div>
               <div className="absolute h-full rounded bg-red-500/20 border border-red-500/50 flex items-center px-2" style={{ left: '66.6%', width: '16.6%' }}>
                  <span className="text-[9px] text-red-500 font-mono">Purge [16:00-17:00]</span>
               </div>
            </div>
            
            {/* Swimlane 3 */}
            <div className="relative h-8 border-l border-white/10 pl-2">
               <div className="text-[9px] font-mono text-on-surface-variant/60 absolute -left-2 -top-4">Personnel Shifts</div>
               <div className="absolute h-full rounded bg-cyan-500/20 border border-cyan-500/50 flex items-center px-2" style={{ left: '66.6%', width: '8.3%' }}>
                  <span className="text-[8px] text-cyan-500 font-mono whitespace-nowrap overflow-hidden">Handover</span>
               </div>
            </div>

            {/* AI Highlight for Overlap with Warning Icon */}
            <div className="absolute top-0 bottom-6 z-10 pointer-events-none" style={{ left: '66.6%', width: '8.3%' }}>
               {/* Outline Box */}
               <div className="absolute inset-0 border border-red-500/80 bg-red-500/10"></div>
               {/* Glowing Warning Label */}
               <div className="absolute -top-7 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-auto">
                 <span className="text-sm animate-bounce filter drop-shadow-[0_0_5px_rgba(255,0,0,0.8)]">⚠️</span>
                 <div className="bg-black border border-red-500 text-[8px] text-red-500 font-mono px-1.5 py-0.5 rounded whitespace-nowrap shadow-[0_0_10px_rgba(255,0,0,0.3)] mt-0.5">
                   Predicted 3-Way Compound Risk Overlap
                 </div>
               </div>
            </div>

            {/* Timeline marks (12:00 to 18:00) */}
            <div className="absolute bottom-0 left-0 right-0 h-1 flex justify-between border-t border-white/10">
               <span className="text-[9px] font-mono text-white/40 mt-1">12:00</span>
               <span className="text-[9px] font-mono text-white/40 mt-1">13:00</span>
               <span className="text-[9px] font-mono text-white/40 mt-1">14:00</span>
               <span className="text-[9px] font-mono text-white/40 mt-1">15:00</span>
               <span className="text-[9px] font-mono text-white/40 mt-1">16:00</span>
               <span className="text-[9px] font-mono text-white/40 mt-1">17:00</span>
               <span className="text-[9px] font-mono text-white/40 mt-1">18:00</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
