import React, { Suspense, useRef, useEffect, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Grid, Html } from '@react-three/drei';
import * as THREE from 'three';
import { Model } from './FactoryModel.jsx';
import coordsData from './coordinates.json';

const getZoneBounds = (zoneId) => {
  let start = null;
  let end = null;
  for (const item of coordsData) {
    if (item.id.toLowerCase() === `${zoneId.toLowerCase()} start`) {
      start = item.position;
    } else if (item.id.toLowerCase() === `${zoneId.toLowerCase()} end`) {
      end = item.position;
    }
  }
  if (start && end) {
    const minX = Math.min(start[0], end[0]);
    const maxX = Math.max(start[0], end[0]);
    const minZ = Math.min(start[2], end[2]);
    const maxZ = Math.max(start[2], end[2]);
    return {
      x: (minX + maxX) / 2,
      z: (minZ + maxZ) / 2,
      width: maxX - minX,
      depth: maxZ - minZ
    };
  }
  // Fallback if not found
  const fb = zoneId.coordinates || [0, 0, 0];
  return { x: fb[0], z: fb[2], width: 10, depth: 10 };
};

// ─── Grid floor: measures bounding box once on mount ─────────────────────────
function GridFloor({ modelRef }) {
  const [bottomY, setBottomY] = React.useState(null);

  useEffect(() => {
    if (!modelRef.current) return;
    const timer = setTimeout(() => {
      const box = new THREE.Box3().setFromObject(modelRef.current);
      if (isFinite(box.min.y)) setBottomY(box.min.y);
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  if (bottomY === null) return null;

  return (
    <Grid
      position={[0, bottomY, 0]}
      args={[30, 30]}
      cellSize={0.5}
      cellThickness={0.6}
      cellColor="#00ccdd"
      sectionSize={2.5}
      sectionThickness={1.0}
      sectionColor="#0044cc"
      fadeDistance={25}
      fadeStrength={1.2}
      infiniteGrid={false}
    />
  );
}

function HeatmapOverlays({ zones }) {
  return (
    <group position={[0, -4.95, 0]}>
      {zones.map((zone, idx) => {
        const bounds = getZoneBounds(zone.zone_id);
        const opacity = zone.risk_level === 'SAFE' ? 0.0 : 0.25;
        
        // Skip rendering if safe to save GPU
        if (opacity === 0) return null;

        return (
          <mesh key={idx} position={[bounds.x, 0, bounds.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[bounds.width, bounds.depth]} />
            <meshBasicMaterial 
              color={zone.color} 
              transparent 
              opacity={opacity}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}
    </group>
  );
}

// CRITICAL: wrap in React.memo so the 3D scene only re-renders when
// status flips (NORMAL ↔ CRITICAL), not every 2-second sensor poll.
const SceneContents = React.memo(function SceneContents({ status, sensors, heatmapZones }) {
  const modelGroupRef = useRef();

  return (
    <group>
      <group ref={modelGroupRef}>
        <group position={[0, -5, 0]}>
          <Model scale={[5, 5, 5]} status={status} sensors={sensors} />
        </group>
      </group>
      <GridFloor modelRef={modelGroupRef} />
      {/* <HeatmapOverlays zones={heatmapZones} /> */}
    </group>
  );
});

export const SENSOR_META = {
  h2s_gas:             { dangerAbove: 20 },
  core_temp_1:         { dangerAbove: 90 },
  core_temp_2:         { dangerAbove: 90 },
  core_temp_3:         { dangerAbove: 90 },
  ir_sensor:           { dangerAbove: 60 },
  electrochemical:     { dangerAbove: 15 },
  hydraulic_pressure:  { dangerAbove: 95 },
  flow_sensor:         { dangerAbove: 160 },
  moisture:            { dangerAbove: 70 },
  vibration_hz:        { dangerAbove: 25 },
  humidity:            { dangerAbove: 80 },
  pressure_sensor:     { dangerAbove: 115 },
  catalytic_sensor:    { dangerAbove: 20 },
};

// ─── Derive status string from sensors (outside Canvas to keep it pure React) ─
function getSensorStatus(sensors) {
  if (!sensors?.length) return 'NORMAL';
  const isCritical = sensors.some(s => {
    const meta = SENSOR_META[s.name];
    return meta && s.value > meta.dangerAbove;
  });
  return isCritical ? 'CRITICAL' : 'NORMAL';
}

function getAlertLevel(sensors) {
  if (!sensors?.length) return 'nominal';
  
  let hasCritical = false;
  let hasWarning = false;
  
  for (const s of sensors) {
    const meta = SENSOR_META[s.name];
    if (meta) {
      if (s.value > meta.dangerAbove) {
        hasCritical = true;
        break;
      } else if (s.value > meta.dangerAbove * 0.90) {
        hasWarning = true;
      }
    }
  }
  
  if (hasCritical) return 'critical';
  if (hasWarning) return 'warning';
  return 'nominal';
}


// ─── Main component ───────────────────────────────────────────────────────────
export default function ThreeScene({ sensors, heatmapZones = [] }) {
  // Derive stable strings so Canvas only re-renders when they change
  const status = useMemo(() => getSensorStatus(sensors), [sensors]);
  const alertLevel = useMemo(() => getAlertLevel(sensors), [sensors]);

  const statusText = alertLevel === 'critical' ? 'CRITICAL HAZARD DETECTED'
    : alertLevel === 'warning' ? 'WARNING: CHECK EXPOSURES'
      : 'TELEMETRY NOMINAL';
  const statusColor = alertLevel === 'critical'
    ? 'text-red-400 border-red-500/30 bg-red-500/10 animate-pulse'
    : alertLevel === 'warning'
      ? 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10'
      : 'text-cyan-400 border-cyan-500/20 bg-cyan-500/5';

  return (
    <div className="w-full h-full relative">
      <Canvas
        camera={{ position: [7.60, -3.19, 3.51], fov: 40, near: 0.5, far: 500 }}
        gl={{
          antialias: false,           // biggest single GPU win — MSAA is very expensive
          powerPreference: 'high-performance',
          alpha: true,                // Transparent background so glass UI works
          stencil: false,             // not needed
          depth: true,
          preserveDrawingBuffer: false,
        }}
        frameloop="always"            // Render continuously for autorotate and smooth interaction
        dpr={[1, 1.5]}               // cap pixel ratio to 1.5 (saves ~44% GPU on Retina)
        performance={{ min: 0.5 }}    // R3F adaptive performance: drop to 0.5× DPR if slow
      >
        {/* Transparent background */}

        {/* Fewer, cheaper lights */}
        <ambientLight intensity={alertLevel === 'critical' ? 0.5 : 1.6}
          color={alertLevel === 'critical' ? '#ff6666' : '#ffffff'} />
        <directionalLight position={[0, 10, 5]} intensity={1.2} color="#00eeff" />
        <directionalLight position={[-5, 6, -5]} intensity={0.4} color="#0044ff" />

        <Suspense fallback={null}>
          <SceneContents status={status} sensors={sensors} heatmapZones={heatmapZones} />
        </Suspense>

        <OrbitControls
          enableZoom
          enablePan={true}
          makeDefault
          target={[0, -4, 0]}
          minDistance={2}
          maxDistance={150}
          maxPolarAngle={Math.PI / 2 - 0.05}
          autoRotate
          autoRotateSpeed={0.5}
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
