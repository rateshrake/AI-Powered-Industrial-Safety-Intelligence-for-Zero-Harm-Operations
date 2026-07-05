// src/components/ThreeScene.jsx
// Performance-optimised Three.js scene
import React, { Suspense, useRef, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Bounds, useBounds, Grid } from '@react-three/drei';
import * as THREE from 'three';
import { Model } from './Magic3d_pbr_model_ff130599-7d52-46aa-be7b-52f24434c6fb.jsx';

// ─── Grid floor: measures bounding box once on mount ─────────────────────────
function GridFloor({ modelRef }) {
  const [bottomY, setBottomY] = React.useState(null);

  useEffect(() => {
    if (!modelRef.current) return;
    // Delay measurement until geometry is committed to GPU
    const timer = setTimeout(() => {
      const box = new THREE.Box3().setFromObject(modelRef.current);
      if (isFinite(box.min.y)) setBottomY(box.min.y);
    }, 600);
    return () => clearTimeout(timer);
  }, []); // intentionally empty — measure once

  if (bottomY === null) return null;

  return (
    <Grid
      position={[0, bottomY, 0]}
      args={[30, 30]}          // reduced from 40×40
      cellSize={0.5}           // coarser cells = fewer lines drawn
      cellThickness={0.6}
      cellColor="#00ccdd"
      sectionSize={2.5}
      sectionThickness={1.0}
      sectionColor="#0044cc"
      fadeDistance={25}        // fade sooner = fewer fragments shaded
      fadeStrength={1.2}
      infiniteGrid={false}
    />
  );
}

// ─── Scene contents — memoised so sensor updates don't thrash the Canvas ──────
// CRITICAL: wrap in React.memo so the 3D scene only re-renders when
// status flips (NORMAL ↔ CRITICAL), not every 2-second sensor poll.
const SceneContents = React.memo(function SceneContents({ status }) {
  const bounds     = useBounds();
  const modelGroupRef = useRef();

  useEffect(() => {
    bounds.refresh().fit();
  }, []); // fit once on mount

  return (
    <group>
      <group ref={modelGroupRef}>
        <Model scale={[15, 15, 15]} status={status} />
      </group>
      <GridFloor modelRef={modelGroupRef} />
    </group>
  );
});

// ─── Derive status string from sensors (outside Canvas to keep it pure React) ─
function getSensorStatus(sensors) {
  if (!sensors?.length) return 'NORMAL';
  const gas      = sensors.find(s => s.name === 'gasLevel')?.value    ?? 0;
  const temp     = sensors.find(s => s.name === 'temperature')?.value ?? 0;
  const pressure = sensors.find(s => s.name === 'pressure')?.value    ?? 0;
  if (gas > 80 || temp > 85 || pressure > 85) return 'CRITICAL';
  return 'NORMAL';
}

function getAlertLevel(sensors) {
  if (!sensors?.length) return 'nominal';
  const gas  = sensors.find(s => s.name === 'gasLevel')?.value    ?? 0;
  const temp = sensors.find(s => s.name === 'temperature')?.value ?? 0;
  const pres = sensors.find(s => s.name === 'pressure')?.value    ?? 0;
  if (gas > 80 || temp > 85 || pres > 85) return 'critical';
  if (gas > 60 || temp > 70 || pres > 75) return 'warning';
  return 'nominal';
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function ThreeScene({ sensors }) {
  // Derive stable strings so Canvas only re-renders when they change
  const status     = useMemo(() => getSensorStatus(sensors), [sensors]);
  const alertLevel = useMemo(() => getAlertLevel(sensors), [sensors]);

  const statusText  = alertLevel === 'critical' ? 'CRITICAL HAZARD DETECTED'
                    : alertLevel === 'warning'  ? 'WARNING: CHECK EXPOSURES'
                    : 'TELEMETRY NOMINAL';
  const statusColor = alertLevel === 'critical'
    ? 'text-red-400 border-red-500/30 bg-red-500/10 animate-pulse'
    : alertLevel === 'warning'
    ? 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10'
    : 'text-cyan-400 border-cyan-500/20 bg-cyan-500/5';

  return (
    <div className="w-full h-full relative">
      <Canvas
        camera={{ position: [20, 3, 0], fov: 40, near: 0.5, far: 500 }}
        gl={{
          antialias: false,           // biggest single GPU win — MSAA is very expensive
          powerPreference: 'high-performance',
          alpha: false,               // no compositing with page background
          stencil: false,             // not needed
          depth: true,
          preserveDrawingBuffer: false,
        }}
        frameloop="demand"            // only render when something changes
        dpr={[1, 1.5]}               // cap pixel ratio to 1.5 (saves ~44% GPU on Retina)
        performance={{ min: 0.5 }}    // R3F adaptive performance: drop to 0.5× DPR if slow
      >
        <color attach="background" args={['#030510']} />

        {/* Fewer, cheaper lights */}
        <ambientLight intensity={alertLevel === 'critical' ? 0.5 : 1.6}
          color={alertLevel === 'critical' ? '#ff6666' : '#ffffff'} />
        <directionalLight position={[0, 10, 5]} intensity={1.2} color="#00eeff" />
        <directionalLight position={[-5, 6, -5]} intensity={0.4} color="#0044ff" />
        {/* Removed second pointLight — directional lights are free, point lights cost per fragment */}

        <Suspense fallback={null}>
          <Bounds fit clip observe margin={1.2}>
            <SceneContents status={status} />
          </Bounds>
        </Suspense>

        <OrbitControls
          enableZoom
          enablePan={false}
          makeDefault
          target={[0, 0, 0]}
          minDistance={2}
          maxDistance={80}
          // Throttle control updates so they only trigger renders when actually dragging
          onChange={undefined}
        />
      </Canvas>

      {/* Overlay — pure CSS, zero GPU cost */}
      <div className="absolute top-4 left-4 pointer-events-none flex flex-col gap-2">
        <div className={`px-4 py-2 rounded border backdrop-blur-md font-display font-bold text-sm tracking-widest ${statusColor}`}>
          {statusText}
        </div>
        <div className="px-3 py-1.5 rounded border border-white/5 bg-black/50 backdrop-blur-md text-xs font-mono text-on-surface-variant flex flex-col">
          <span>Active Asset: magic3d_twin_v1.0</span>
          <span>Render: WebGL2 · Demand</span>
          <span>DPR: capped 1.5×</span>
        </div>
      </div>

      <div className="absolute bottom-4 right-4 pointer-events-none">
        <div className="px-3 py-1.5 rounded border border-white/5 bg-black/50 backdrop-blur-md text-xs font-mono text-on-surface-variant">
          Drag to rotate · Scroll to zoom
        </div>
      </div>
    </div>
  );
}
