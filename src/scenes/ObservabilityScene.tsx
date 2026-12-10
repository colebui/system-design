import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Glow, Hotspot, Matte, PathMover, Person, Platform, Sign, Spin } from '../three/kit'

const A = '#5fffd7'

function Bars() {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return
      const h = 0.25 + Math.abs(Math.sin(clock.elapsedTime * 0.8 + i * 0.7)) * 1 + (i === 9 ? Math.max(0, Math.sin(clock.elapsedTime * 0.5)) * 0.6 : 0)
      m.scale.y = h
      m.position.y = -0.8 + h / 2
    })
  })
  return (
    <group>
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el }} position={[-2.2 + i * 0.4, 0, 0.06]}>
          <boxGeometry args={[0.26, 1, 0.02]} />
          <Glow color={i === 9 ? '#ff5c8a' : A} intensity={1.6} />
        </mesh>
      ))}
    </group>
  )
}

function Dial({ x, color, speed }: { x: number; color: string; speed: number }) {
  const n = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (n.current) n.current.rotation.z = Math.sin(clock.elapsedTime * speed + x) * 1.1
  })
  return (
    <group position={[x, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 0.06, 32]} />
        <Matte color="#0a0f18" />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <ringGeometry args={[0.3, 0.36, 32, 1, -0.6, Math.PI + 1.2]} />
        <Glow color={color} intensity={1.6} />
      </mesh>
      <mesh ref={n} position={[0, 0, 0.05]}>
        <boxGeometry args={[0.03, 0.55, 0.01]} />
        <Glow color="#fff" intensity={2} />
      </mesh>
    </group>
  )
}

function Paper() {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!ref.current) return
    ref.current.position.y += dt * 0.15
    if (ref.current.position.y > 0.6) ref.current.position.y = 0
  })
  return (
    <group ref={ref}>
      <mesh position={[0, 0.5, 0]}>
        <planeGeometry args={[0.7, 1.6]} />
        <meshStandardMaterial color="#f5f3ea" side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh key={i} position={[-0.05 + ((i * 7) % 3) * 0.04, -0.15 + i * 0.12, 0.01]}>
          <planeGeometry args={[0.45 - ((i * 5) % 4) * 0.06, 0.03]} />
          <meshBasicMaterial color={i % 5 === 3 ? '#d02020' : '#333'} />
        </mesh>
      ))}
    </group>
  )
}

function Siren() {
  const light = useRef<THREE.SpotLight>(null)
  return (
    <group>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.3, 0.35, 0.2, 16]} />
        <Matte color="#333" />
      </mesh>
      <mesh position={[0, 0.6, 0]}>
        <sphereGeometry args={[0.32, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#ff2040" emissive="#ff2040" emissiveIntensity={1.2} transmission={0.4} toneMapped={false} />
      </mesh>
      <group position={[0, 0.7, 0]}>
        <Spin speed={4}>
          <mesh position={[0.15, 0, 0]}>
            <boxGeometry args={[0.1, 0.15, 0.3]} />
            <Glow color="#ffffff" intensity={3} />
          </mesh>
          <spotLight ref={light} position={[0, 0, 0]} angle={0.4} intensity={20} color="#ff2040" distance={8} />
        </Spin>
      </group>
    </group>
  )
}

export default function ObservabilityScene() {
  // a request hopping across services
  const services: { x: number; z: number; name: string }[] = [
    { x: -4.5, z: -3.4, name: 'gateway' },
    { x: -2, z: -3.8, name: 'messaging' },
    { x: 0.5, z: -3.4, name: 'database' },
    { x: 3, z: -3.8, name: 'queue' },
    { x: 5.2, z: -3.4, name: 'push worker' },
  ]
  const tracePath = services.map((s) => [s.x, 1.6, s.z] as [number, number, number])
  return (
    <group>
      <Platform size={[14, 0.4, 10]} color={A} />

      {/* services and trace beam in the back */}
      <Hotspot id="trace" beacon={[0.5, 3.4, -3.6]}>
        {services.map((s, i) => (
          <group key={s.name} position={[s.x, 0, s.z]}>
            <Block size={[1.2, 1.3, 0.9]} position={[0, 0.65, 0]} color="#122030" edge={i === 4 ? '#ff5c8a' : A} />
            <Sign text={s.name} position={[0, 1.55 + 0.35, 0]} size={0.16} color={i === 4 ? '#ff5c8a' : '#cfe'} billboard />
          </group>
        ))}
        {tracePath.slice(0, -1).map((p, i) => {
          const q = tracePath[i + 1]
          const len = Math.hypot(q[0] - p[0], q[2] - p[2])
          return (
            <mesh key={i} position={[(p[0] + q[0]) / 2, 1.5, (p[2] + q[2]) / 2]} rotation={[0, -Math.atan2(q[2] - p[2], q[0] - p[0]), 0]}>
              <boxGeometry args={[len, 0.03, 0.03]} />
              <Glow color={A} intensity={1.2} opacity={0.6} />
            </mesh>
          )
        })}
        <PathMover points={tracePath} closed={false} speed={2.2} face={false}>
          <mesh>
            <sphereGeometry args={[0.16, 12, 12]} />
            <Glow color="#ffffff" intensity={4} />
          </mesh>
        </PathMover>
        <Sign text="trace r-7f3:  12ms → 40ms → 8ms → 5ms → 1900ms ⚠" position={[0.5, 2.7, -3.6]} size={0.17} color={A} billboard />
      </Hotspot>

      {/* big screen = dashboards */}
      <Hotspot id="screen" position={[0, 0, -1]} beacon={[2.8, 3.6, 0]}>
        <Block size={[5.4, 2.2, 0.12]} position={[0, 2.3, 0]} color="#060b12" edge={A} />
        <group position={[0, 2.3, 0]}>
          <Bars />
          <Sign text="GRAFANA · sends/sec" position={[-1.7, 0.85, 0.07]} size={0.14} color={A} />
        </group>
        <mesh position={[0, 0.6, 0]}>
          <boxGeometry args={[0.15, 1.2, 0.15]} />
          <Matte color="#333" />
        </mesh>
      </Hotspot>

      {/* desk with gauges */}
      <Block size={[6, 0.9, 1.3]} position={[0, 0.45, 1.6]} color="#1a2436" edge="#2e3e58" />
      <Hotspot id="gauges" position={[-1.2, 1.2, 1.4]} beacon={[0, 1.2, 0]}>
        <group rotation={[-0.5, 0, 0]}>
          <Block size={[2.6, 0.9, 0.1]} color="#111a28" />
          <group position={[0, 0, 0.06]}>
            <Dial x={-0.85} color="#22e39a" speed={1} />
            <Dial x={0} color="#ffd23e" speed={0.7} />
            <Dial x={0.85} color="#ff5c8a" speed={1.6} />
          </group>
        </group>
        <Sign text="RPS · p99 · errors" position={[0, -0.05, 0.5]} size={0.12} color="#9fb4d9" />
      </Hotspot>

      {/* log printer */}
      <Hotspot id="printer" position={[2, 0.9, 1.6]} beacon={[0, 1.9, 0]}>
        <Block size={[1, 0.4, 0.7]} position={[0, 0.2, 0]} color="#d9dee8" />
        <group position={[0, 0.4, -0.1]} rotation={[-0.3, 0, 0]}>
          <Paper />
        </group>
      </Hotspot>

      {/* operator */}
      <Person color="#2c4a7a" position={[0, 0, 3]} />

      {/* siren */}
      <Hotspot id="siren" position={[-3.6, 0.9, 1.6]} beacon={[0, 1.6, 0]}>
        <Siren />
      </Hotspot>
    </group>
  )
}
