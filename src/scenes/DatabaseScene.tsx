import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Bob, Glow, Hotspot, Matte, Person, Platform, Sign } from '../three/kit'

const A = '#7c8cff'
const bookColors = ['#7c8cff', '#4fd1c5', '#f6ad55', '#fc8181', '#9f7aea', '#68d391', '#63b3ed']

function Shelf({ label, position, seed }: { label: string; position: [number, number, number]; seed: number }) {
  const books = useMemo(() => {
    const out: { x: number; y: number; h: number; c: string }[] = []
    for (let r = 0; r < 4; r++) {
      let x = -0.85
      let i = 0
      while (x < 0.8) {
        const w = 0.09 + ((seed * 7 + r * 13 + i * 31) % 5) * 0.012
        const h = 0.38 + ((seed + i * 17 + r) % 4) * 0.04
        out.push({ x: x + w / 2, y: 0.35 + r * 0.6 + h / 2, h, c: bookColors[(seed + i + r * 3) % bookColors.length] })
        x += w + 0.015
        i++
      }
    }
    return out
  }, [seed])
  return (
    <group position={position}>
      <Block size={[2, 2.75, 0.55]} position={[0, 1.37, -0.05]} color="#2a1d14" radius={0.02} />
      {[0, 1, 2, 3, 4].map((r) => (
        <mesh key={r} position={[0, 0.3 + r * 0.6, 0.05]}>
          <boxGeometry args={[1.9, 0.05, 0.5]} />
          <Matte color="#3d2a1c" />
        </mesh>
      ))}
      {books.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, 0.08]}>
          <boxGeometry args={[0.08, b.h, 0.36]} />
          <meshStandardMaterial color={b.c} emissive={b.c} emissiveIntensity={0.25} />
        </mesh>
      ))}
      <Sign text={label} position={[0, 2.95, 0.1]} size={0.2} color={A} />
    </group>
  )
}

function Librarian() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.x = Math.sin(clock.elapsedTime * 0.6) * 2.6
  })
  return (
    <group ref={ref} position={[0, 0, -1]}>
      <Hotspot id="librarian" beacon={[0, 2.1, 0]}>
        <Person color="#5a4ab0" />
        <group position={[0.3, 0.9, 0.2]}>
          <Block size={[0.3, 0.4, 0.08]} color="#f6ad55" radius={0.02} />
        </group>
      </Hotspot>
    </group>
  )
}

export default function DatabaseScene() {
  return (
    <group>
      <Platform size={[14, 0.4, 11]} color={A} />
      {/* marble floor inlay */}
      <mesh position={[0, 0.01, 0.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.2, 48]} />
        <Matte color="#1c2140" rough={0.2} metal={0.5} />
      </mesh>
      {/* columns */}
      {[-5.5, 5.5].map((x) =>
        [-4].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 2, z]}>
            <cylinderGeometry args={[0.3, 0.35, 4, 16]} />
            <Matte color="#d8d4cc" rough={0.4} />
          </mesh>
        )),
      )}

      <Hotspot id="shelves" position={[0, 0, -3.6]} beacon={[0, 3.7, 0.4]}>
        <Shelf label="users" position={[-3.3, 0, 0]} seed={1} />
        <Shelf label="messages" position={[-1.1, 0, 0]} seed={4} />
        <Shelf label="conversations" position={[1.1, 0, 0]} seed={7} />
        <Shelf label="settings" position={[3.3, 0, 0]} seed={9} />
      </Hotspot>

      <Librarian />

      {/* card catalog = index */}
      <Hotspot id="catalog" position={[-4.4, 0, 0.6]} beacon={[0, 2.4, 0]}>
        <Block size={[1.4, 1.5, 0.9]} position={[0, 0.75, 0]} color="#3b2a1d" />
        {Array.from({ length: 12 }).map((_, i) => (
          <group key={i} position={[-0.45 + (i % 4) * 0.3, 0.35 + Math.floor(i / 4) * 0.42, 0.46]}>
            <mesh>
              <boxGeometry args={[0.24, 0.3, 0.02]} />
              <Matte color="#5b4330" />
            </mesh>
            <mesh position={[0, -0.06, 0.02]}>
              <boxGeometry args={[0.08, 0.03, 0.03]} />
              <Glow color={A} intensity={1.5} />
            </mesh>
          </group>
        ))}
        {/* one drawer pulled out */}
        <Block size={[0.24, 0.3, 0.6]} position={[0.15, 1.19, 0.7]} color="#6b5340" radius={0.02} />
        <Sign text="A–Z" position={[0, 1.75, 0]} size={0.2} color={A} billboard />
      </Hotspot>

      {/* document cabinet = Mongo */}
      <Hotspot id="cabinet" position={[4.5, 0, 0.6]} beacon={[0, 2.6, 0]}>
        <Block size={[1.1, 1.9, 0.9]} position={[0, 0.95, 0]} color="#2c3e3a" edge="#4fd1c5" metal={0.6} />
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 0.4 + i * 0.6, 0.46]}>
            <boxGeometry args={[0.3, 0.05, 0.04]} />
            <Glow color="#4fd1c5" intensity={1.5} />
          </mesh>
        ))}
        {/* floating folders of different shapes */}
        {[0, 1, 2].map((i) => (
          <Bob key={i} amp={0.07} phase={i * 1.4}>
            <group position={[-0.3 + i * 0.35, 2.15 + i * 0.12, 0.2]} rotation={[0, -0.3, 0.15 * (i - 1)]}>
              <Block size={[0.34, 0.26 + i * 0.07, 0.03]} color="#f6e05e" radius={0.01} />
            </group>
          </Bob>
        ))}
        <Sign text="{ JSON }" position={[0, 2.95, 0]} size={0.17} color="#4fd1c5" billboard />
      </Hotspot>

      {/* ledger on a lectern = transactions */}
      <Hotspot id="ledger" position={[0, 0, 0.5]} beacon={[0, 2.2, 0]}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.12, 0.3, 1, 12]} />
          <Matte color="#3b2a1d" />
        </mesh>
        <group position={[0, 1.05, 0]} rotation={[-0.4, 0, 0]}>
          <Block size={[1, 0.06, 0.7]} color="#5a1f1f" radius={0.02} />
          <mesh position={[-0.22, 0.04, 0]}>
            <boxGeometry args={[0.44, 0.02, 0.62]} />
            <Matte color="#f5ecd7" />
          </mesh>
          <mesh position={[0.22, 0.04, 0]}>
            <boxGeometry args={[0.44, 0.02, 0.62]} />
            <Matte color="#f5ecd7" />
          </mesh>
          {/* quill */}
          <mesh position={[0.3, 0.2, 0.1]} rotation={[0.3, 0, -0.7]}>
            <coneGeometry args={[0.04, 0.5, 6]} />
            <Glow color={A} intensity={1.5} />
          </mesh>
        </group>
      </Hotspot>

      {/* copy room / vault = replicas */}
      <Hotspot id="vault" position={[4.4, 0, 3.6]} beacon={[0, 2.4, 0]}>
        <Block size={[1.6, 1.6, 0.4]} position={[0, 0.8, 0]} color="#30384a" edge={A} metal={0.8} rough={0.3} />
        <mesh position={[0, 0.8, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.45, 0.06, 8, 32]} />
          <Glow color={A} intensity={1.8} />
        </mesh>
        {[-0.18, 0.18].map((x, i) => (
          <mesh key={i} position={[x, 0.8, 0.22]} rotation={[0, 0, i ? Math.PI / 4 : -Math.PI / 4]}>
            <boxGeometry args={[0.06, 0.6, 0.04]} />
            <Glow color={A} intensity={1.2} />
          </mesh>
        ))}
        <Sign text="REPLICA ×2 · BACKUP" position={[0, 1.95, 0]} size={0.16} color={A} billboard />
      </Hotspot>
    </group>
  )
}
