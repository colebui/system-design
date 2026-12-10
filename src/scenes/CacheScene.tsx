import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Glow, Hotspot, Matte, Person, Platform, Sign } from '../three/kit'

const A = '#ff4d4d'

function Bottle({ color, x, stale = false }: { color: string; x: number; stale?: boolean }) {
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.5, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={stale ? 0.15 : 1.1} toneMapped={false} transparent opacity={stale ? 0.5 : 0.95} />
      </mesh>
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.04, 0.09, 0.25, 10]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={stale ? 0.1 : 0.8} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Needle() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    // load swings between low (cache warm) and high (cache cold)
    const k = (Math.sin(clock.elapsedTime * 0.5) + 1) / 2
    if (ref.current) ref.current.rotation.z = THREE.MathUtils.lerp(1.2, -1.2, k * k)
  })
  return (
    <group ref={ref}>
      <mesh position={[0, 0.3, 0.05]}>
        <boxGeometry args={[0.04, 0.6, 0.02]} />
        <Glow color="#ffffff" intensity={2} />
      </mesh>
    </group>
  )
}

/** Bartender reaching to the rail (hit) most of the time, sometimes running to the hatch (miss). */
function Bartender() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 8
    let x = 0
    if (t > 5.5 && t < 7.5) x = THREE.MathUtils.smoothstep(t, 5.5, 6.3) * 2.6 - THREE.MathUtils.smoothstep(t, 6.8, 7.5) * 2.6
    else x = Math.sin(clock.elapsedTime * 2) * 0.8
    if (ref.current) ref.current.position.x = x
  })
  return (
    <group ref={ref} position={[0, 0, -1.6]}>
      <Person color="#1b1b1b" />
      <mesh position={[0, 0.98, 0.2]}>
        <boxGeometry args={[0.2, 0.06, 0.02]} />
        <Matte color="#cc2222" />
      </mesh>
    </group>
  )
}

export default function CacheScene() {
  const bottleColors = ['#ff4d4d', '#ff8a3d', '#ffd23e', '#22e39a', '#3ee6ff', '#7c8cff', '#c58bff']
  return (
    <group>
      <Platform size={[14, 0.4, 11]} color={A} />
      {/* bar counter */}
      <Block size={[7, 1.1, 1]} position={[-0.5, 0.55, 0]} color="#3a1f18" edge="#5a2e22" />
      <Block size={[7.3, 0.1, 1.2]} position={[-0.5, 1.15, 0]} color="#1a0f0c" rough={0.15} metal={0.4} />

      <Bartender />

      {/* speed rail */}
      <Hotspot id="rail" position={[-1.3, 1.2, 0.35]} beacon={[0, 1.4, 0]}>
        <Block size={[4.4, 0.08, 0.35]} position={[0, 0, 0]} color="#888" metal={0.9} rough={0.2} />
        {bottleColors.slice(0, 6).map((c, i) => (
          <Bottle key={i} color={c} x={-1.85 + i * 0.6} />
        ))}
        <Sign text="REDIS · in memory" position={[0, -0.35, 0.25]} size={0.15} color={A} />
      </Hotspot>

      {/* expiry tags */}
      <Hotspot id="ttl" position={[1.9, 1.2, 0.35]} beacon={[0, 1.4, 0]}>
        <Bottle color="#c58bff" x={0} stale />
        <group position={[0.25, 0.5, 0.1]} rotation={[0, 0, -0.3]}>
          <Block size={[0.32, 0.2, 0.01]} color="#ffd23e" radius={0.01} />
          <Sign text="TTL 60s" position={[0, 0, 0.01]} size={0.06} color="#111" />
        </group>
        <Sign text="STALE" position={[0, 1.05, 0]} size={0.14} color="#ffd23e" billboard />
      </Hotspot>

      {/* full rail = eviction */}
      <Hotspot id="evict" position={[-4.4, 1.2, 0.2]} beacon={[0, 1.6, 0]}>
        <group rotation={[0, 0, 1.2]} position={[0, 0.15, 0]}>
          <Bottle color="#555c70" x={0} stale />
        </group>
        <Sign text="LRU → out" position={[0, 0.95, 0]} size={0.13} color="#aab" billboard />
      </Hotspot>

      {/* cellar hatch = database */}
      <Hotspot id="cellar" position={[3.6, 0, -1.8]} beacon={[0, 1.6, 0]}>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.6, 1.6]} />
          <meshBasicMaterial color="#000" />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.1, 1.2, 4, 1, Math.PI / 4]} />
          <Glow color="#7c8cff" intensity={2} />
        </mesh>
        {/* stairs going down out of sight */}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0, -0.1 - i * 0.12, -0.5 + i * 0.3]}>
            <boxGeometry args={[1.2, 0.06, 0.28]} />
            <Matte color="#2a3045" />
          </mesh>
        ))}
        <Sign text="CELLAR = DATABASE (slow trip)" position={[0, 0.5, 0.9]} size={0.15} color="#7c8cff" billboard />
      </Hotspot>

      {/* gauge = DB load */}
      <Hotspot id="gauge" position={[5.2, 0, 1.2]} beacon={[0, 2.7, 0]}>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 1.6, 8]} />
          <Matte color="#555" />
        </mesh>
        <group position={[0, 1.9, 0]} rotation={[0, -0.5, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.6, 0.6, 0.1, 32]} />
            <Matte color="#0b0f18" />
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <ringGeometry args={[0.45, 0.55, 32, 1, -0.3, 1.1]} />
            <Glow color="#ff3355" intensity={2} />
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <ringGeometry args={[0.45, 0.55, 32, 1, 0.8, 1.2]} />
            <Glow color="#ffd23e" intensity={1.5} />
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <ringGeometry args={[0.45, 0.55, 32, 1, 2, 1.4]} />
            <Glow color="#22e39a" intensity={1.5} />
          </mesh>
          <Needle />
          <Sign text="DB LOAD" position={[0, -0.3, 0.07]} size={0.1} color="#ddd" />
        </group>
      </Hotspot>

      {/* the crowd */}
      <Hotspot id="crowd" position={[-0.5, 0, 3]} beacon={[0, 2.2, 0]}>
        {Array.from({ length: 14 }).map((_, i) => (
          <group key={i} position={[-3 + (i % 7) * 1, 0, (i > 6 ? 1 : 0) * 0.9 - 0.4]} rotation={[0, Math.PI, 0]}>
            <Person color={['#3a6ea5', '#a53a6e', '#6ea53a', '#a5833a'][i % 4]} scale={0.75} />
          </group>
        ))}
        <Sign text="millions of reads" position={[0, 1.55, 1.2]} size={0.2} color="#9fb4d9" billboard />
      </Hotspot>
    </group>
  )
}
