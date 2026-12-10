import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Blink, Glow, Hotspot, Matte, Platform, Sign, Spin } from '../three/kit'

const A = '#ffd23e'
const lanes = [-3, -1, 1, 3] // z of each booth lane; lane 3 (z=3) is unhealthy

function Car({ color }: { color: string }) {
  return (
    <group>
      <Block size={[1.1, 0.38, 0.62]} position={[0, 0.3, 0]} color={color} metal={0.5} rough={0.3} />
      <Block size={[0.6, 0.3, 0.55]} position={[-0.1, 0.6, 0]} color="#0e1a2a" metal={0.7} rough={0.1} />
      <mesh position={[0.56, 0.32, 0]}>
        <boxGeometry args={[0.02, 0.08, 0.45]} />
        <Glow color="#fff7c0" intensity={4} />
      </mesh>
    </group>
  )
}

/** Cars come from the left on one road, then get waved round-robin into healthy lanes. */
function Traffic() {
  const cars = useRef<(THREE.Group | null)[]>([])
  const colors = ['#ff5c8a', '#3ee6ff', '#22e39a', '#c58bff', '#ff8a3d', '#7c8cff']
  const healthy = [0, 1, 2]
  useFrame(({ clock }) => {
    const period = 6
    cars.current.forEach((g, i) => {
      if (!g) return
      const t = (clock.elapsedTime + (i * period) / colors.length) % period
      const cycle = Math.floor((clock.elapsedTime + (i * period) / colors.length) / period)
      const lane = lanes[healthy[(i + cycle) % healthy.length]]
      const u = t / period
      // x from -8 to 7, merge into lane between x=-4 and x=0
      const x = -8 + u * 15
      const m = THREE.MathUtils.smoothstep(x, -4.5, -0.5)
      g.position.set(x, 0, THREE.MathUtils.lerp(0, lane, m))
      const z2 = THREE.MathUtils.lerp(0, lane, THREE.MathUtils.smoothstep(x + 0.2, -4.5, -0.5))
      g.rotation.y = -Math.atan2(z2 - g.position.z, 0.2)
    })
  })
  return (
    <Hotspot id="cars" beacon={[-6, 1.6, 0]}>
      {colors.map((c, i) => (
        <group key={i} ref={(el) => { cars.current[i] = el }}>
          <Car color={c} />
        </group>
      ))}
    </Hotspot>
  )
}

function Booth({ z, down = false }: { z: number; down?: boolean }) {
  const c = down ? '#ff3355' : A
  return (
    <group position={[2, 0, z]}>
      <Block size={[1, 1.8, 0.7]} position={[0, 0.9, -0.85]} color="#141d30" edge={c} />
      <Block size={[1.3, 0.14, 2.4]} position={[0, 2.05, -0.5]} color="#111827" edge={c} />
      <mesh position={[0.66, 2.05, -0.5]}>
        <boxGeometry args={[0.02, 0.06, 2.3]} />
        <Glow color={c} intensity={1.6} />
      </mesh>
      {!down && <Blink position={[0.52, 1.4, -0.85]} color="#22e39a" rate={4} phase={z} size={0.07} />}
      {down && (
        <group position={[0, 1.2, 0.05]} rotation={[0, Math.PI / 2, 0]}>
          <mesh rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.9, 0.12, 0.05]} />
            <Glow color="#ff3355" intensity={3} />
          </mesh>
          <mesh rotation={[0, 0, -Math.PI / 4]}>
            <boxGeometry args={[0.9, 0.12, 0.05]} />
            <Glow color="#ff3355" intensity={3} />
          </mesh>
        </group>
      )}
    </group>
  )
}

export default function LoadBalancerScene() {
  return (
    <group>
      <Platform size={[17, 0.4, 10]} color={A} />
      {/* road */}
      <mesh position={[-4.5, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 1.4]} />
        <Matte color="#05080f" />
      </mesh>
      <mesh position={[3, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 8.4]} />
        <Matte color="#05080f" />
      </mesh>
      {lanes.map((z) => (
        <mesh key={z} position={[4.5, 0.02, z + 1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[5, 0.05]} />
          <Glow color={A} intensity={1} />
        </mesh>
      ))}

      {/* control tower = load balancer */}
      <Hotspot id="tower" position={[-2.6, 0, -2.4]} beacon={[0, 4.6, 0]}>
        <mesh position={[0, 1.6, 0]}>
          <cylinderGeometry args={[0.35, 0.55, 3.2, 16]} />
          <Matte color="#1b2640" />
        </mesh>
        <mesh position={[0, 3.5, 0]}>
          <cylinderGeometry args={[0.95, 0.7, 0.8, 16]} />
          <meshPhysicalMaterial color={A} transmission={0.5} roughness={0.1} emissive={A} emissiveIntensity={0.5} />
        </mesh>
        <group position={[0, 4.05, 0]}>
          <Spin speed={2}>
            <mesh position={[0.4, 0, 0]}>
              <boxGeometry args={[0.6, 0.1, 0.1]} />
              <Glow color={A} intensity={3} />
            </mesh>
          </Spin>
        </group>
        <Sign text="LOAD BALANCER" position={[0, 0.5, 0.65]} size={0.2} color={A} billboard />
      </Hotspot>

      {/* booths */}
      <Hotspot id="booths" beacon={[2, 3.1, -1]}>
        {lanes.slice(0, 3).map((z) => (
          <Booth key={z} z={z} />
        ))}
      </Hotspot>
      {[1, 2, 3].map((n, i) => (
        <Sign key={n} text={`server ${n}`} position={[2, 2.4, lanes[i] - 0.85]} size={0.17} color="#e8f1ff" billboard />
      ))}

      <Hotspot id="closed" beacon={[2, 3.1, 3]}>
        <Booth z={3} down />
        <Sign text="server 4 · health check failed" position={[2, 2.5, 2.2]} size={0.15} color="#ff3355" billboard />
      </Hotspot>

      {/* algorithm signs */}
      <Hotspot id="algo" position={[-0.5, 0, 2.8]} beacon={[0, 3, 0]}>
        <mesh position={[0, 1, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 2, 8]} />
          <Matte color="#666" />
        </mesh>
        <group position={[0, 2.1, 0]} rotation={[0, -0.4, 0]}>
          <Block size={[2.2, 0.8, 0.08]} color="#1a6a3a" radius={0.04} />
          <Sign text="ROUND ROBIN" position={[0, 0.15, 0.05]} size={0.18} color="#fff" />
          <Sign text="1 → 2 → 3 → 1 …" position={[0, -0.15, 0.05]} size={0.14} color="#fff" />
        </group>
      </Hotspot>

      <Traffic />
    </group>
  )
}
