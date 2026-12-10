import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Bob, Glow, Hotspot, Matte, Platform, Sign } from '../three/kit'

const A = '#3d9bff'
const boxColors = ['#3d9bff', '#ff8a3d', '#22e39a', '#ff5c8a', '#ffd23e', '#c58bff']

function Container({ color, position, rotation }: { color: string; position: [number, number, number]; rotation?: [number, number, number] }) {
  return (
    <group position={position} rotation={rotation}>
      <Block size={[1.4, 0.6, 0.6]} color={color} radius={0.03} metal={0.4} rough={0.5} />
      {[-0.45, -0.15, 0.15, 0.45].map((x) => (
        <mesh key={x} position={[x, 0, 0.305]}>
          <boxGeometry args={[0.05, 0.5, 0.01]} />
          <meshStandardMaterial color="#000" transparent opacity={0.25} />
        </mesh>
      ))}
    </group>
  )
}

function Ship({ position, stacks }: { position: [number, number, number]; stacks: number[][] }) {
  return (
    <Bob amp={0.06} speed={1.2} phase={position[0]}>
      <group position={position}>
        <Block size={[4.4, 0.9, 1.9]} position={[0, 0.2, 0]} color="#1b2640" edge={A} />
        <Block size={[0.7, 1.2, 1.4]} position={[-1.9, 1.2, 0]} color="#e8ecf4" />
        <mesh position={[-1.9, 1.5, 0.71]}>
          <planeGeometry args={[0.5, 0.2]} />
          <Glow color={A} intensity={1.5} />
        </mesh>
        {stacks.map((col, i) =>
          col.map((c, j) => <Container key={`${i}${j}`} color={boxColors[c]} position={[-0.8 + i * 1.5, 0.95 + j * 0.62, 0]} />),
        )}
      </group>
    </Bob>
  )
}

/** Ship-to-shore crane: the trolley carries a container from the dock out over the ship. */
function Crane() {
  const trolley = useRef<THREE.Group>(null)
  const load = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 8
    const z = t < 3 ? THREE.MathUtils.lerp(-4.4, 3.4, THREE.MathUtils.smoothstep(t, 0, 3)) : t < 4 ? 3.4 : THREE.MathUtils.lerp(3.4, -4.4, THREE.MathUtils.smoothstep(t, 5, 8))
    if (trolley.current) trolley.current.position.z = z
    if (load.current) load.current.visible = t < 3.6 || t > 7.6
  })
  return (
    <group position={[-1, 0, 2.6]} rotation={[0, Math.PI / 2, 0]}>
      <Hotspot id="crane" beacon={[0, 5.6, -3]}>
        {[-1, 1].map((x) =>
          [-4.4, -1.6].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 2.4, z]}>
              <boxGeometry args={[0.2, 4.8, 0.2]} />
              <Matte color="#ffb547" metal={0.6} />
            </mesh>
          )),
        )}
        {[-1, 1].map((x) => (
          <mesh key={x} position={[x, 4.8, -0.2]}>
            <boxGeometry args={[0.25, 0.3, 9]} />
            <Matte color="#ffb547" metal={0.6} />
          </mesh>
        ))}
        <group ref={trolley} position={[0, 4.6, 0]}>
          <Block size={[2.4, 0.3, 0.6]} color="#2a3550" />
          <mesh position={[0, -0.9, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 1.6, 4]} />
            <Matte color="#bbb" />
          </mesh>
          <group ref={load} position={[0, -2, 0]}>
            <Container color={boxColors[2]} position={[0, 0, 0]} />
          </group>
        </group>
      </Hotspot>
    </group>
  )
}

export default function ContainersScene() {
  return (
    <group>
      {/* dock */}
      <Platform size={[6, 0.4, 10]} color={A} position={[-5, -0.2, 0]} />
      {/* water */}
      <mesh position={[3, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 10]} />
        <meshStandardMaterial color="#0a2a4a" roughness={0.1} metalness={0.6} emissive="#06203a" emissiveIntensity={0.6} />
      </mesh>

      <Hotspot id="ship" beacon={[3, 4, 2.6]}>
        <Ship position={[3, -0.2, 2.6]} stacks={[[0, 3], [1, 4, 5], [2]]} />
        <Ship position={[3, -0.2, -2.6]} stacks={[[5, 1], [3], [0, 2]]} />
      </Hotspot>

      <Crane />

      {/* a container on the dock */}
      <Hotspot id="box" position={[-6.3, 0, 2.6]} beacon={[0, 1.8, 0]}>
        <Container color={boxColors[0]} position={[0, 0.3, 0]} rotation={[0, Math.PI / 2, 0]} />
        <Sign text="app + runtime + libs" position={[0, 1.15, 0]} size={0.16} color={A} billboard />
      </Hotspot>

      {/* image = stacked blueprints */}
      <Hotspot id="image" position={[-6.3, 0, -0.4]} beacon={[0, 2.2, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0, 0.3 + i * 0.25, 0]} rotation={[0, i * 0.08, 0]}>
            <boxGeometry args={[1.2, 0.08, 0.9]} />
            <Glow color={A} intensity={0.4 + i * 0.3} opacity={0.75} />
          </mesh>
        ))}
        <Sign text="image: chat-api:1.4" position={[0, 1.55, 0]} size={0.15} color={A} billboard />
      </Hotspot>

      {/* manifest clipboard = desired state */}
      <Hotspot id="manifest" position={[-6.4, 0, -3]} beacon={[0, 2.7, 0]}>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 1.2, 8]} />
          <Matte color="#666" />
        </mesh>
        <group position={[0, 1.6, 0]} rotation={[-0.2, 0.5, 0]}>
          <Block size={[1, 1.3, 0.04]} color="#6b4a2a" radius={0.02} />
          <mesh position={[0, -0.05, 0.03]}>
            <planeGeometry args={[0.85, 1.1]} />
            <Matte color="#f5f5f0" />
          </mesh>
          <Sign text="replicas: 3" position={[0, 0.25, 0.04]} size={0.12} color="#1a5ad0" />
          <Sign text="image: 1.4" position={[0, 0.02, 0.04]} size={0.12} color="#1a5ad0" />
          <Sign text="cpu: 500m" position={[0, -0.21, 0.04]} size={0.12} color="#1a5ad0" />
        </group>
      </Hotspot>

      {/* the helm wheel: Kubernetes = helmsman, part of crane hotspot story */}
      <group position={[-3.8, 0.6, 3.9]} rotation={[0, 0, 0]}>
        <mesh>
          <torusGeometry args={[0.5, 0.05, 8, 7]} />
          <Glow color={A} intensity={2} />
        </mesh>
        {Array.from({ length: 7 }).map((_, i) => (
          <mesh key={i} rotation={[0, 0, (i / 7) * Math.PI * 2]}>
            <boxGeometry args={[0.05, 1.2, 0.05]} />
            <Glow color={A} intensity={1.2} />
          </mesh>
        ))}
      </group>

      {/* cracked container being replaced */}
      <Hotspot id="heal" position={[-4, 0, -4.2]} beacon={[0, 2, 0]}>
        <group rotation={[0, 0, 0.12]}>
          <Container color="#553333" position={[0, 0.3, 0]} />
        </group>
        <mesh position={[0, 0.35, 0.31]} rotation={[0, 0, 0.9]}>
          <boxGeometry args={[0.6, 0.04, 0.02]} />
          <Glow color="#ff3355" intensity={3} />
        </mesh>
        <Sign text="crashed → replaced" position={[0, 1.2, 0]} size={0.15} color="#ff9a9a" billboard />
      </Hotspot>
    </group>
  )
}
