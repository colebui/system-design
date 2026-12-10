import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Glow, Hotspot, Matte, PathMover, Platform, Sign } from '../three/kit'

const A = '#c58bff'

function Tower({ position, h = 3 }: { position: [number, number, number]; h?: number }) {
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.55, 0.6, h, 16]} />
        <Matte color="#3a3550" />
      </mesh>
      <mesh position={[0, h + 0.55, 0]}>
        <coneGeometry args={[0.75, 1.1, 16]} />
        <Glow color={A} intensity={0.8} />
      </mesh>
    </group>
  )
}

function House({ position, label, color }: { position: [number, number, number]; label: string; color: string }) {
  return (
    <group position={position}>
      <Block size={[1.3, 1, 1.1]} position={[0, 0.5, 0]} color="#2a2640" edge={color} />
      <mesh position={[0, 1.35, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[1.05, 0.7, 4]} />
        <Glow color={color} intensity={0.9} />
      </mesh>
      <mesh position={[0.45, 0.6, 0.56]}>
        <planeGeometry args={[0.25, 0.25]} />
        <Glow color="#fff0b0" intensity={1.5} />
      </mesh>
      {/* own database barrel */}
      <mesh position={[-0.9, 0.25, 0.3]}>
        <cylinderGeometry args={[0.22, 0.22, 0.5, 16]} />
        <Glow color={color} intensity={0.6} />
      </mesh>
      <Sign text={label} position={[0, 2.05, 0]} size={0.2} color={color} billboard />
    </group>
  )
}

function Scale() {
  const beam = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (beam.current) beam.current.rotation.z = Math.sin(clock.elapsedTime * 0.8) * 0.25
  })
  return (
    <group>
      <mesh position={[0, 1, 0]}>
        <cylinderGeometry args={[0.06, 0.2, 2, 8]} />
        <Matte color="#c9a64a" metal={0.9} rough={0.2} />
      </mesh>
      <group ref={beam} position={[0, 2, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 2.2, 8]} />
          <Matte color="#c9a64a" metal={0.9} rough={0.2} />
        </mesh>
        {[-1, 1].map((x) => (
          <mesh key={x} position={[x, -0.4, 0]}>
            <cylinderGeometry args={[0.35, 0.25, 0.08, 16]} />
            <Glow color={x < 0 ? '#3ee6ff' : A} intensity={1.2} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

export default function ArchitectureScene() {
  const houses: [number, number, number][] = [
    [3.2, 0, -2.6],
    [6.3, 0, -2.6],
    [3.2, 0, 0.6],
    [6.3, 0, 0.6],
  ]
  const road: [number, number, number][] = [
    [3.2, 0.12, -1],
    [6.3, 0.12, -1],
    [6.3, 0.12, 2.1],
    [4.75, 0.12, 3.2],
    [3.2, 0.12, 2.1],
  ]
  return (
    <group>
      {/* two islands with a river between */}
      <Platform size={[7, 0.4, 10]} color="#3ee6ff" position={[-4.5, -0.2, 0]} />
      <Platform size={[7, 0.4, 10]} color={A} position={[4.5, -0.2, 0]} />
      <mesh position={[0, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2, 10]} />
        <meshStandardMaterial color="#0a2a4a" emissive="#08304a" emissiveIntensity={0.6} metalness={0.5} roughness={0.1} />
      </mesh>
      <Sign text="MONOLITH" position={[-4.5, 0.05, 4.4]} rotation={[-Math.PI / 2, 0, 0]} size={0.5} color="#3ee6ff" />
      <Sign text="MICROSERVICES" position={[4.5, 0.05, 4.4]} rotation={[-Math.PI / 2, 0, 0]} size={0.5} color={A} />

      {/* the castle */}
      <Hotspot id="castle" position={[-4.5, 0, -0.6]} beacon={[0, 5.4, 0]}>
        <Block size={[3.6, 2.6, 2.6]} position={[0, 1.3, 0]} color="#302c48" edge="#3ee6ff" />
        <Tower position={[-1.8, 0, -1.3]} />
        <Tower position={[1.8, 0, -1.3]} />
        <Tower position={[-1.8, 0, 1.3]} />
        <Tower position={[1.8, 0, 1.3]} />
        <Tower position={[0, 0, 0]} h={3.8} />
        {/* gate */}
        <mesh position={[0, 0.7, 1.31]}>
          <planeGeometry args={[0.9, 1.4]} />
          <Glow color="#3ee6ff" intensity={1.2} />
        </mesh>
        <Sign text="auth · messaging · notifications · payments" position={[0, 2.95, 1.4]} size={0.15} color="#e8f1ff" />
      </Hotspot>

      {/* the village */}
      <Hotspot id="village" beacon={[4.75, 3.4, -1]}>
        <House position={houses[0]} label="auth" color="#ff5c8a" />
        <House position={houses[1]} label="messaging" color="#22e39a" />
        <House position={houses[2]} label="notifications" color="#ff8a3d" />
        <House position={houses[3]} label="payments" color="#ffd23e" />
      </Hotspot>

      {/* roads with packets */}
      <Hotspot id="roads" beacon={[4.75, 1.4, -1]}>
        {road.map((p, i) => {
          const q = road[(i + 1) % road.length]
          const len = Math.hypot(q[0] - p[0], q[2] - p[2])
          return (
            <mesh key={i} position={[(p[0] + q[0]) / 2, 0.03, (p[2] + q[2]) / 2]} rotation={[-Math.PI / 2, 0, -Math.atan2(q[2] - p[2], q[0] - p[0])]}>
              <planeGeometry args={[len, 0.3]} />
              <Glow color={A} intensity={0.5} />
            </mesh>
          )
        })}
        {[0, 0.25, 0.5, 0.75].map((o) => (
          <PathMover key={o} points={road} speed={1.6} offset={o}>
            <mesh>
              <sphereGeometry args={[0.13, 12, 12]} />
              <Glow color="#ffffff" intensity={3} />
            </mesh>
          </PathMover>
        ))}
      </Hotspot>

      {/* gateway */}
      <Hotspot id="gateway" position={[4.75, 0, 3.7]} beacon={[0, 2.6, 0]}>
        <Block size={[0.3, 1.8, 0.3]} position={[-0.8, 0.9, 0]} color="#2a2640" edge={A} />
        <Block size={[0.3, 1.8, 0.3]} position={[0.8, 0.9, 0]} color="#2a2640" edge={A} />
        <Block size={[2, 0.35, 0.35]} position={[0, 1.95, 0]} color="#2a2640" edge={A} />
        <Sign text="API GATEWAY" position={[0, 1.95, 0.2]} size={0.16} color={A} />
      </Hotspot>

      {/* the trade-off scale on the bridge */}
      <Hotspot id="tradeoff" position={[0, -0.2, 2.4]} beacon={[0, 3, 0]}>
        <Block size={[2.4, 0.15, 1]} position={[0, 0.1, 0]} color="#4a3a2a" />
        <Scale />
      </Hotspot>
    </group>
  )
}
