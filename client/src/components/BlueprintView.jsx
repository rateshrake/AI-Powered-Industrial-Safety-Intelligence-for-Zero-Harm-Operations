// src/components/BlueprintView.jsx
// Orthographic top-down 2D blueprint view of the 3D factory model
import React, { Suspense, useRef, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrthographicCamera, OrbitControls } from '@react-three/drei';
import { Model } from './Magic3d_pbr_model_ff130599-7d52-46aa-be7b-52f24434c6fb.jsx';
import coordinatesData from './coordinates.json';
import * as THREE from 'three';

// Coordinate normalization utility
export function map3DTo2DPlane(x3d, z3d, containerWidth, containerHeight, factoryBounds) {
  const normX = (x3d - factoryBounds.minX) / (factoryBounds.maxX - factoryBounds.minX);
  const normZ = (z3d - factoryBounds.minZ) / (factoryBounds.maxZ - factoryBounds.minZ);
  return {
    left: normX * containerWidth,
    top: normZ * containerHeight,
  };
}

function OrthoSetup() {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 100, 0);
    camera.lookAt(0, 0, 0);
    camera.up.set(0, 0, -1);
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

function BlueprintModel() {
  return (
    <group>
      <Model
        scale={[15, 15, 15]}
        status="NORMAL"
      />
    </group>
  );
}

export default function BlueprintView({ heatZones = [], showHeat = false }) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 100, 0], zoom: 55, near: 0.1, far: 1000, up: [0, 0, -1] }}
      gl={{ antialias: true }}
      style={{ background: '#030c18', width: '100%', height: '100%' }}
    >
      <OrthoSetup />
      <ambientLight intensity={2.0} color="#00ddff" />
      <directionalLight position={[0, 20, 0]} intensity={1.5} color="#ffffff" />

      <Suspense fallback={null}>
        <BlueprintModel />
      </Suspense>

      <OrbitControls
        enableRotate={false}
        enableZoom={true}
        enablePan={true}
        mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
        makeDefault
      />
    </Canvas>
  );
}
