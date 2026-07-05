// Magic3d_pbr_model_ff130599-7d52-46aa-be7b-52f24434c6fb.jsx
// Performance-optimised: single useFrame, shared geometry/material, CSS labels
import React, { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, Edges, Html } from '@react-three/drei'
import * as THREE from 'three'
import coordinatesData from './coordinates.json'

// ─── Shared geometry + material for ALL markers (huge draw-call saving) ────────
const SPHERE_GEO = new THREE.SphereGeometry(0.015, 8, 8) // lowered segments: 8×8 vs 16×16

const CCTV_MAT  = new THREE.MeshBasicMaterial({ color: '#ff3333' })
const SENSOR_MAT = new THREE.MeshBasicMaterial({ color: '#00ff88' })

// Single shared edge material per status to avoid recreating objects each render
function useEdgeMaterial(status) {
  return useMemo(() => ({
    color: status === 'CRITICAL' ? '#ff6666' : '#00ffff',
  }), [status])
}

// ─── Individual Marker – no per-marker useFrame, no pointLights ──────────────
// Labels rendered as plain HTML (fast) only while on the active Digital Twin tab.
function Marker({ position, type }) {
  const isCCTV = type.startsWith('cctv')
  const mat    = isCCTV ? CCTV_MAT : SENSOR_MAT

  return (
    <group position={position}>
      {/* Reuse shared geometry & material — zero extra GPU allocations */}
      <mesh geometry={SPHERE_GEO} material={mat} />

      {/* Html label: occlude=false + distanceFactor avoids expensive occlusion ray-cast */}
      <Html
        distanceFactor={12}
        center
        position={[0, 0.05, 0]}
        occlude={false}
        style={{ pointerEvents: 'none' }}
      >
        <div style={{
          background: 'rgba(0,0,0,0.75)',
          color: '#fff',
          padding: '1px 6px',
          borderRadius: 3,
          border: '1px solid rgba(255,255,255,0.15)',
          fontSize: 9,
          fontFamily: 'monospace',
          whiteSpace: 'nowrap',
          backdropFilter: 'blur(4px)',
        }}>
          {type.toUpperCase()}
        </div>
      </Html>
    </group>
  )
}

// Memoize marker list so it never re-renders when Model props change
const MarkerList = React.memo(function MarkerList() {
  return coordinatesData.map((item) => (
    <Marker key={item.id} type={item.id} position={item.position} />
  ))
})

// ─── Model ───────────────────────────────────────────────────────────────────
export function Model({ status, ...props }) {
  const { nodes } = useGLTF('/magic3d_pbr_model_ff130599-7d52-46aa-be7b-52f24434c6fb.glb')
  const meshRef = useRef()

  const baseColor     = status === 'CRITICAL' ? '#ff3333' : '#002244'
  const emissiveColor = status === 'CRITICAL' ? '#ff0000' : '#00ffff'

  // Memoize material so it isn't recreated when sensors update
  const material = useMemo(() => new THREE.MeshStandardMaterial({
    color:            baseColor,
    metalness:        0.9,
    roughness:        0.15,
    emissive:         new THREE.Color(emissiveColor),
    emissiveIntensity: 0.5,
    transparent:      true,
    opacity:          0.75,
  }), [status]) // only rebuild when status changes (NORMAL ↔ CRITICAL)

  const edgeMat = useEdgeMaterial(status)

  // Single useFrame for pulsing glow — runs only when the canvas is rendered
  useFrame(({ clock }) => {
    if (meshRef.current) {
      meshRef.current.material.emissiveIntensity =
        Math.sin(clock.getElapsedTime() * 2) * 0.35 + 0.65
    }
  })

  return (
    <group {...props} dispose={null}>
      <mesh
        ref={meshRef}
        geometry={nodes['tripo_node_ff130599-7d52-46aa-be7b-52f24434c6fb'].geometry}
        material={material}
      >
        <Edges
          linewidth={1}
          threshold={20}
          color={edgeMat.color}
        />
      </mesh>

      {/* Markers — memoized, never causes model re-render */}
      <MarkerList />
    </group>
  )
}

// Preload GLB asset so it starts fetching before the component mounts
useGLTF.preload('/magic3d_pbr_model_ff130599-7d52-46aa-be7b-52f24434c6fb.glb')
