import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Bob, Glow, Hotspot, Matte, MessageBubble, Platform, Sign } from '../three/kit'

const A = '#3ee6ff'

function CarBody({ color = '#22e39a' }: { color?: string }) {
  return (
    <group>
      <Block size={[1.8, 0.5, 0.95]} position={[0, 0.4, 0]} color={color} metal={0.5} rough={0.3} />
      <Block size={[1, 0.45, 0.85]} position={[-0.15, 0.85, 0]} color="#0e1a2a" metal={0.7} rough={0.1} />
      {[
        [0.6, 0.45],
        [-0.6, 0.45],
        [0.6, -0.45],
        [-0.6, -0.45],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.18, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 0.12, 16]} />
          <Matte color="#111" />
        </mesh>
      ))}
      <mesh position={[0.91, 0.45, 0.3]}>
        <boxGeometry args={[0.02, 0.1, 0.2]} />
        <Glow color="#fff7c0" intensity={4} />
      </mesh>
      <mesh position={[0.91, 0.45, -0.3]}>
        <boxGeometry args={[0.02, 0.1, 0.2]} />
        <Glow color="#fff7c0" intensity={4} />
      </mesh>
    </group>
  )
}

/** Car drives the lane, stops at the speaker, then at the window, then leaves. */
function DrivingCar() {
  const ref = useRef<THREE.Group>(null)
  const ticket = useRef<THREE.Group>(null)
  const bag = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const T = 12
    const t = clock.elapsedTime % T
    // keyframes: x position over time with stops
    const keys: [number, number][] = [
      [0, -7],
      [2, -2.2], // arrive speaker
      [4.5, -2.2], // order
      [5.5, 1.6], // arrive window
      [8.5, 1.6], // pickup
      [12, 8],
    ]
    let x = keys[0][1]
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, x0] = keys[i]
      const [t1, x1] = keys[i + 1]
      if (t >= t0 && t <= t1) {
        const k = THREE.MathUtils.smoothstep(t, t0, t1)
        x = x0 + (x1 - x0) * k
      }
    }
    if (ref.current) ref.current.position.x = x
    if (ticket.current) {
      const on = t > 2.3 && t < 4.6
      const k = on ? THREE.MathUtils.clamp((t - 2.3) / 2, 0, 1) : 0
      ticket.current.visible = on
      ticket.current.position.set(-2.2 + k * 0.2, 1.4 + k * 1.4, 1.5 - k * 2.4)
    }
    if (bag.current) {
      const on = t > 6 && t < 8.6
      const k = on ? THREE.MathUtils.clamp((t - 6) / 2.2, 0, 1) : 0
      bag.current.visible = on
      bag.current.position.set(1.6, 1.3, -0.4 + k * 1.6)
    }
  })
  return (
    <>
      <group ref={ref} position={[-7, 0, 2]}>
        <Hotspot id="car" beacon={[0, 1.9, 0]}>
          <CarBody />
        </Hotspot>
      </group>
      <group ref={ticket}>
        <MessageBubble scale={0.8} />
      </group>
      <group ref={bag}>
        <Block size={[0.5, 0.6, 0.35]} color="#d9b98a" radius={0.03} />
        <Sign text="201" position={[0, 0, 0.19]} size={0.16} color="#0b1220" />
      </group>
    </>
  )
}

export default function ApiScene() {
  return (
    <group>
      <Platform size={[16, 0.4, 10]} color={A} />
      {/* road lane */}
      <mesh position={[0, 0.01, 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 1.8]} />
        <Matte color="#060a12" />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[-7 + i * 2, 0.02, 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.8, 0.07]} />
          <Glow color={A} intensity={1.5} />
        </mesh>
      ))}

      {/* the restaurant = backend */}
      <Block size={[6, 3, 3.4]} position={[2.5, 1.5, -1.6]} color="#141d30" edge={A} />
      <Block size={[6.4, 0.25, 3.8]} position={[2.5, 3.1, -1.6]} color="#0c1322" edge={A} />
      <Sign text="BACKEND" position={[2.5, 2.6, 0.12]} size={0.45} color={A} />

      {/* pickup window */}
      <Hotspot id="pickup" position={[1.6, 0, 0.12]} beacon={[0, 2.2, 0.5]}>
        <mesh position={[0, 1.3, 0]}>
          <boxGeometry args={[1.3, 0.9, 0.05]} />
          <Glow color={A} intensity={0.6} opacity={0.35} />
        </mesh>
        <mesh position={[0, 0.82, 0.15]}>
          <boxGeometry args={[1.4, 0.08, 0.35]} />
          <Matte color="#2b3956" />
        </mesh>
      </Hotspot>

      {/* menu board = the contract */}
      <Hotspot id="menu" position={[-4.6, 0, 0]} beacon={[0, 3.9, 0]}>
        <mesh position={[0, 1, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 2, 8]} />
          <Matte color="#555" />
        </mesh>
        <group position={[0, 2.5, 0]} rotation={[0, 0.25, 0]}>
          <Block size={[2.8, 1.9, 0.15]} color="#0a1220" edge={A} />
          <Sign text="API CONTRACT" position={[0, 0.7, 0.09]} size={0.2} color={A} />
          <Sign text="POST   /messages" position={[-1.2, 0.3, 0.09]} size={0.17} color="#22e39a" anchorX="left" />
          <Sign text="GET    /conversations/:id" position={[-1.2, 0, 0.09]} size={0.17} color="#7cc7ff" anchorX="left" />
          <Sign text="PUT    /settings" position={[-1.2, -0.3, 0.09]} size={0.17} color="#ffd23e" anchorX="left" />
          <Sign text="DELETE /messages/:id" position={[-1.2, -0.6, 0.09]} size={0.17} color="#ff5c8a" anchorX="left" />
        </group>
      </Hotspot>

      {/* speaker box = endpoint */}
      <Hotspot id="speaker" position={[-2.2, 0, 0.7]} beacon={[0, 2.2, 0]}>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 1.2, 8]} />
          <Matte color="#555" />
        </mesh>
        <Block size={[0.6, 0.8, 0.4]} position={[0, 1.4, 0]} color="#1c2a44" edge={A} />
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 1.55 - i * 0.14, 0.21]}>
            <boxGeometry args={[0.4, 0.04, 0.01]} />
            <Glow color={A} intensity={1.5} />
          </mesh>
        ))}
      </Hotspot>

      {/* request ticket hovering by the restaurant */}
      <Hotspot id="ticket" position={[-2.4, 0, -2.2]} beacon={[0, 3.6, 0]}>
        <Bob amp={0.08}>
          <group position={[0, 2.3, 0]} rotation={[0, 0.4, 0]}>
            <Block size={[1.4, 1.5, 0.05]} color="#fffaf0" radius={0.03} />
            <Sign text="POST /messages" position={[0, 0.55, 0.04]} size={0.13} color="#0a7a4a" />
            <Sign text="Authorization: Bearer ..." position={[0, 0.3, 0.04]} size={0.085} color="#333" />
            <Sign text="Content-Type: json" position={[0, 0.15, 0.04]} size={0.085} color="#333" />
            <Sign text={'{ "to": "sam",'} position={[0, -0.15, 0.04]} size={0.1} color="#7a3aa8" />
            <Sign text={'"text": "Running late!" }'} position={[0, -0.35, 0.04]} size={0.1} color="#7a3aa8" />
          </group>
        </Bob>
      </Hotspot>

      <DrivingCar />
    </group>
  )
}
