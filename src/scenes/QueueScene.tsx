import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Glow, Hotspot, Matte, PathMover, Person, Platform, Sign } from '../three/kit'

const A = '#ff8a3d'
const bagColors = ['#3d6bff', '#22e39a', '#ff5c8a', '#ffd23e', '#c58bff', '#3ee6ff']

function Robot({ phase }: { phase: number }) {
  const arm = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (arm.current) arm.current.rotation.x = Math.sin(clock.elapsedTime * 3 + phase) * 0.7 - 0.4
  })
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.35, 0.45, 1, 16]} />
        <Matte color="#d9dee8" metal={0.5} rough={0.3} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <boxGeometry args={[0.6, 0.45, 0.5]} />
        <Matte color="#e8ecf4" metal={0.3} rough={0.3} />
      </mesh>
      <mesh position={[0, 1.22, 0.26]}>
        <boxGeometry args={[0.4, 0.1, 0.02]} />
        <Glow color={A} intensity={2.5} />
      </mesh>
      <group ref={arm} position={[0.4, 1, 0]}>
        <mesh position={[0, 0, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.06, 0.6, 4, 8]} />
          <Matte color="#9aa4b8" metal={0.8} />
        </mesh>
      </group>
    </group>
  )
}

function Belt() {
  // moving rollers
  const tex = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (tex.current) tex.current.children.forEach((c) => (c.rotation.z -= dt * 4))
  })
  return (
    <group>
      <Block size={[10, 0.25, 1.3]} position={[0, 0.9, 0]} color="#22262f" />
      <group ref={tex}>
        {Array.from({ length: 20 }).map((_, i) => (
          <mesh key={i} position={[-4.75 + i * 0.5, 0.75, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.1, 1.3, 8]} />
            <Matte color="#555c6a" metal={0.8} />
          </mesh>
        ))}
      </group>
      {[-4.5, -1.5, 1.5, 4.5].map((x) => (
        <mesh key={x} position={[x, 0.35, 0]}>
          <boxGeometry args={[0.15, 0.7, 1]} />
          <Matte color="#333" />
        </mesh>
      ))}
      <mesh position={[0, 1.04, 0.66]}>
        <boxGeometry args={[10, 0.04, 0.04]} />
        <Glow color={A} intensity={2} />
      </mesh>
    </group>
  )
}

export default function QueueScene() {
  return (
    <group>
      <Platform size={[16, 0.4, 10]} color={A} />

      {/* check-in desk = producer */}
      <Hotspot id="desk" position={[-6.2, 0, 0.6]} beacon={[0, 2.4, 0]}>
        <Block size={[1.6, 1.1, 1.8]} position={[0, 0.55, 0]} color="#1d2a44" edge={A} />
        <Sign text="API" position={[0, 0.6, 0.92]} size={0.28} color={A} />
        <Person color="#4a7bd0" position={[-1.2, 0, 0.6]} />
        <Sign text="201 ✓  (no waiting)" position={[-1.2, 1.9, 0.6]} size={0.16} color="#22e39a" billboard />
      </Hotspot>

      {/* the belt */}
      <Hotspot id="belt" position={[0, 0, 0]} beacon={[-2, 2.2, 0]}>
        <Belt />
        <Sign text="QUEUE  (RabbitMQ · Kafka · SQS)" position={[0, 0.45, 0.72]} size={0.2} color={A} />
      </Hotspot>

      {/* bags on the belt */}
      <Hotspot id="bags" beacon={[1, 2.3, 0]}>
        {bagColors.map((c, i) => (
          <PathMover key={i} points={[[-5, 1.25, 0], [4.6, 1.25, 0]]} closed={false} speed={0.9} offset={i / bagColors.length} face={false}>
            <Block size={[0.55, 0.45, 0.4]} color={c} radius={0.06} />
            <mesh position={[0, 0.3, 0]}>
              <torusGeometry args={[0.1, 0.025, 6, 12, Math.PI]} />
              <Matte color="#222" />
            </mesh>
          </PathMover>
        ))}
      </Hotspot>

      {/* workers */}
      <Hotspot id="workers" position={[5.8, 0, 0]} beacon={[0, 2.6, 0]}>
        {[-1.4, 0, 1.4].map((z, i) => (
          <group key={z} position={[0, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
            <Robot phase={i * 2} />
          </group>
        ))}
        <Sign text="workers → push notifications" position={[0, 2.05, 0]} size={0.16} color={A} billboard />
      </Hotspot>

      {/* spike pile-up */}
      <Hotspot id="spike" position={[-3.6, 0, -2.8]} beacon={[0, 2.3, 0]}>
        {Array.from({ length: 10 }).map((_, i) => (
          <group key={i} position={[(i % 4) * 0.5 - 0.75, 0.22 + Math.floor(i / 4) * 0.45, (i % 2) * 0.3]} rotation={[0, i * 0.4, 0]}>
            <Block size={[0.5, 0.42, 0.38]} color={bagColors[i % bagColors.length]} radius={0.05} />
          </group>
        ))}
        <Sign text="midnight spike" position={[0, 1.65, 0]} size={0.18} color="#ffd23e" billboard />
      </Hotspot>

      {/* dead-letter shelf */}
      <Hotspot id="dlq" position={[3.2, 0, -3.2]} beacon={[0, 2.6, 0]}>
        <Block size={[2, 1.8, 0.6]} position={[0, 0.9, 0]} color="#2a1a1a" edge="#ff3355" />
        <mesh position={[0, 0.9, 0.05]}>
          <boxGeometry args={[1.9, 0.05, 0.55]} />
          <Matte color="#4a2a2a" />
        </mesh>
        <Block size={[0.5, 0.4, 0.35]} position={[-0.4, 1.15, 0.05]} color="#5a5a5a" radius={0.05} />
        <Block size={[0.45, 0.4, 0.35]} position={[0.3, 0.35, 0.05]} color="#6a4a4a" radius={0.05} />
        <Sign text="DEAD LETTERS" position={[0, 2.05, 0]} size={0.18} color="#ff3355" billboard />
      </Hotspot>
    </group>
  )
}
