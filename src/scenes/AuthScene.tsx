import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Bob, Glow, Hotspot, Matte, PathMover, Person, Platform, Sign } from '../three/kit'

const A = '#ff5c8a'

function ScanBeam() {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = 1.2 + Math.sin(clock.elapsedTime * 3) * 0.9
  })
  return (
    <mesh ref={ref}>
      <boxGeometry args={[1.5, 0.04, 0.5]} />
      <Glow color="#22e39a" intensity={3} />
    </mesh>
  )
}

export default function AuthScene() {
  // the line of travelers
  const walk: [number, number, number][] = [
    [-7, 0, 2.6],
    [-4.6, 0, 2.6],
    [-2.6, 0, 2.6],
    [0.2, 0, 2.6],
    [2.6, 0, 2.2],
    [4.2, 0, 0.5],
    [4.4, 0, -2.6],
  ]
  return (
    <group>
      <Platform size={[16, 0.4, 10]} color={A} />
      {/* stanchion rope line */}
      {Array.from({ length: 8 }).map((_, i) => (
        <group key={i} position={[-7 + i * 1, 0, 3.4]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.04, 0.06, 0.9, 8]} />
            <Matte color="#9aa4b8" metal={0.9} rough={0.2} />
          </mesh>
          {i < 7 && (
            <mesh position={[0.5, 0.82, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.025, 0.025, 1, 6]} />
              <Glow color={A} intensity={1.2} />
            </mesh>
          )}
        </group>
      ))}

      {/* ID podium */}
      <Hotspot id="id" position={[-4.6, 0, 1.2]} beacon={[0, 2.6, 0]}>
        <Block size={[1.2, 1.2, 0.7]} position={[0, 0.6, 0]} color="#1d2a44" edge={A} />
        <Person color="#2c4a7a" position={[0, 0, -0.75]} />
        <group position={[0.2, 1.25, 0.1]} rotation={[-0.6, 0, 0]}>
          <Block size={[0.5, 0.32, 0.03]} color="#e9eef7" radius={0.02} />
          <mesh position={[-0.13, 0, 0.02]}>
            <boxGeometry args={[0.14, 0.18, 0.01]} />
            <Matte color="#8aa" />
          </mesh>
        </group>
        <Sign text="ID CHECK" position={[0, 1.95, -0.75]} size={0.2} color={A} billboard />
      </Hotspot>

      {/* boarding pass kiosk = token */}
      <Hotspot id="pass" position={[-2.6, 0, 1.2]} beacon={[0, 2.8, 0]}>
        <Block size={[0.8, 1.8, 0.6]} position={[0, 0.9, 0]} color="#18223a" edge={A} />
        <mesh position={[0, 1.4, 0.31]}>
          <planeGeometry args={[0.6, 0.45]} />
          <Glow color="#7cc7ff" intensity={0.8} />
        </mesh>
        <Bob amp={0.06} speed={3}>
          <group position={[0, 2.25, 0.2]} rotation={[0, 0, 0.1]}>
            <Block size={[0.9, 0.38, 0.02]} color="#fefefe" radius={0.02} />
            <mesh position={[0.3, 0, 0.015]}>
              <boxGeometry args={[0.2, 0.3, 0.005]} />
              <Matte color="#222" />
            </mesh>
            <Sign text="JWT" position={[-0.15, 0, 0.02]} size={0.14} color={A} />
          </group>
        </Bob>
      </Hotspot>

      {/* X-ray belt */}
      <Hotspot id="xray" position={[0, 0, 0.7]} beacon={[0, 2.8, 0]}>
        <Block size={[3.4, 0.7, 0.9]} position={[0, 0.35, 0]} color="#26324a" />
        <Block size={[1.4, 1.4, 1.1]} position={[0, 1.2, 0]} color="#1a2236" edge={A} />
        <mesh position={[0, 1.2, 0.56]}>
          <planeGeometry args={[0.9, 0.8]} />
          <meshBasicMaterial color="#000" />
        </mesh>
        <PathMover points={[[-1.6, 0.85, 0], [1.6, 0.85, 0]]} closed={false} speed={0.8} face={false}>
          <Block size={[0.5, 0.3, 0.4]} color="#3c4f78" radius={0.04} />
        </PathMover>
        <PathMover points={[[-1.6, 0.85, 0], [1.6, 0.85, 0]]} closed={false} speed={0.8} offset={0.5} face={false}>
          <Block size={[0.4, 0.35, 0.35]} color="#7a4a3c" radius={0.04} />
        </PathMover>
      </Hotspot>

      {/* metal detector arch = middleware */}
      <Hotspot id="arch" position={[0.2, 0, 2.6]} beacon={[0, 3.2, 0]}>
        <Block size={[0.25, 2.4, 0.5]} position={[-0.8, 1.2, 0]} color="#1a2236" edge={A} />
        <Block size={[0.25, 2.4, 0.5]} position={[0.8, 1.2, 0]} color="#1a2236" edge={A} />
        <Block size={[1.85, 0.3, 0.5]} position={[0, 2.5, 0]} color="#1a2236" edge={A} />
        <group position={[0, 0, 0]}>
          <ScanBeam />
        </group>
      </Hotspot>

      {/* gates = authorization */}
      <Hotspot id="gates" position={[4.6, 0, -3]} beacon={[0, 3.4, 0]}>
        <Block size={[2.6, 2.6, 0.3]} position={[0, 1.3, 0]} color="#122036" edge="#22e39a" />
        <Sign text="GATE A  ·  members" position={[0, 2.25, 0.18]} size={0.19} color="#22e39a" />
        <mesh position={[0, 1, 0.16]}>
          <planeGeometry args={[1.4, 1.9]} />
          <Glow color="#22e39a" intensity={0.5} opacity={0.4} />
        </mesh>
      </Hotspot>
      <group position={[1.4, 0, -3]}>
        <Block size={[2.4, 2.6, 0.3]} position={[0, 1.3, 0]} color="#22131c" edge="#ff3355" />
        <Sign text="COCKPIT · admins" position={[0, 2.25, 0.18]} size={0.19} color="#ff3355" />
        <mesh position={[0, 0.9, 0.3]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 2, 8]} />
          <Glow color="#ff3355" intensity={2.5} />
        </mesh>
        <Sign text="403" position={[0, 1.3, 0.2]} size={0.45} color="#ff3355" />
      </group>

      {/* expired pass bin */}
      <Hotspot id="expired" position={[-1.8, 0, -2.6]} beacon={[0, 2.2, 0]}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.55, 0.45, 1, 20, 1, true]} />
          <meshStandardMaterial color="#2a3550" side={THREE.DoubleSide} metalness={0.6} roughness={0.4} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <group key={i} position={[(i - 1) * 0.18, 0.95 + i * 0.05, 0]} rotation={[0.3 * i, i, 0.4]}>
            <Block size={[0.6, 0.25, 0.01]} color="#bbb" radius={0.004} />
          </group>
        ))}
        <Sign text="EXPIRED" position={[0, 1.5, 0]} size={0.18} color="#ff9a3d" billboard />
      </Hotspot>

      {/* travelers */}
      {[0, 0.2, 0.4, 0.6, 0.8].map((o, i) => (
        <PathMover key={o} points={walk} closed={false} speed={1} offset={o}>
          <Person color={['#4a7bd0', '#d0884a', '#7a4ad0', '#4ad09a', '#d04a7a'][i]} scale={0.8} />
        </PathMover>
      ))}
    </group>
  )
}
