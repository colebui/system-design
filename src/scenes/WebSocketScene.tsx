import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Blink, Glow, Hotspot, Matte, MessageBubble, Person, Platform, Sign } from '../three/kit'

const A = '#22e39a'

function Phone({ position, dark = false }: { position: [number, number, number]; dark?: boolean }) {
  return (
    <group position={position}>
      <Block size={[1.4, 2.6, 0.25]} position={[0, 1.6, 0]} color="#0d1320" edge={dark ? '#3a4458' : A} radius={0.15} />
      <mesh position={[0, 1.6, 0.13]}>
        <planeGeometry args={[1.2, 2.3]} />
        {dark ? <Matte color="#05070c" /> : <Glow color="#0f3b2c" intensity={0.8} />}
      </mesh>
      {!dark &&
        [0, 1, 2].map((i) => (
          <mesh key={i} position={[i % 2 ? 0.2 : -0.2, 2.3 - i * 0.4, 0.14]}>
            <planeGeometry args={[0.6, 0.25]} />
            <Glow color={i % 2 ? '#7cc7ff' : A} intensity={1.4} />
          </mesh>
        ))}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.9, 1, 0.3, 32]} />
        <Matte color="#101828" />
      </mesh>
    </group>
  )
}

function Capsules({ curve, reverse = false, color }: { curve: THREE.Curve<THREE.Vector3>; reverse?: boolean; color: string }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(({ clock }) => {
    refs.current.forEach((g, i) => {
      if (!g) return
      let u = (clock.elapsedTime * 0.25 + i / 3) % 1
      if (reverse) u = 1 - u
      curve.getPointAt(u, g.position)
    })
  })
  return (
    <>
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(el) => { refs.current[i] = el }}>
          <MessageBubble color={color} scale={0.55} />
        </group>
      ))}
    </>
  )
}

function Courier() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.5
    const k = (Math.sin(t) + 1) / 2
    if (ref.current) {
      ref.current.position.x = THREE.MathUtils.lerp(-4, 4, k)
      ref.current.rotation.y = Math.cos(t) > 0 ? Math.PI / 2 : -Math.PI / 2
    }
  })
  return (
    <group ref={ref} position={[0, 0, 3]}>
      <Hotspot id="courier" beacon={[0, 2, 0]}>
        <Person color="#8a7a5a" scale={0.8} />
        <Block size={[0.4, 0.3, 0.1]} position={[0, 0.6, -0.25]} color="#c9a86a" radius={0.03} />
      </Hotspot>
      <Sign text="any new messages? …no." position={[0, 1.9, 0]} size={0.16} color="#c9a86a" billboard />
    </group>
  )
}

function Pulse() {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const k = (clock.elapsedTime * 0.8) % 1
    if (ref.current) {
      ref.current.scale.setScalar(0.3 + k * 1.6)
      ;(ref.current.material as THREE.MeshBasicMaterial).opacity = 1 - k
    }
  })
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.5, 0.6, 32]} />
      <meshBasicMaterial color={A} transparent toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  )
}

export default function WebSocketScene() {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.6, 3.1, 0),
        new THREE.Vector3(-2.5, 5, 0),
        new THREE.Vector3(0, 5.4, 0),
        new THREE.Vector3(2.5, 5, 0),
        new THREE.Vector3(4.6, 3.6, 0),
      ]),
    [],
  )
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 64, 0.35, 16, false), [curve])
  return (
    <group>
      <Platform size={[14, 0.4, 9]} color={A} />

      <Phone position={[-5, 0, 0]} />
      <Sign text="Maya's phone" position={[-5, 0.6, 1.2]} size={0.2} color="#9fb4d9" />

      {/* server tower */}
      <group position={[5, 0, 0]}>
        <Block size={[1.6, 3.4, 1.4]} position={[0, 1.7, 0]} color="#121b2c" edge={A} metal={0.6} />
        {Array.from({ length: 6 }).map((_, i) => (
          <Blink key={i} position={[-0.5 + (i % 3) * 0.2, 0.8 + Math.floor(i / 3) * 1.2, 0.71]} color={A} rate={3 + i} phase={i} />
        ))}
        <Sign text="server" position={[0, 0.6, 1.2]} size={0.2} color="#9fb4d9" />
      </group>

      {/* the tube */}
      <Hotspot id="tube" beacon={[0, 6.4, 0]}>
        <mesh geometry={tube}>
          <meshPhysicalMaterial color={A} transmission={0.7} roughness={0.1} thickness={0.2} emissive={A} emissiveIntensity={0.25} transparent opacity={0.6} />
        </mesh>
      </Hotspot>
      <Hotspot id="push" position={[0, 0, 0]} beacon={[1.5, 4.4, 0.6]}>
        <Capsules curve={curve} color={A} reverse />
        <Capsules curve={curve} color="#7cc7ff" />
      </Hotspot>
      <Sign text="persistent · both directions" position={[0, 6, 0]} size={0.22} color={A} billboard />

      {/* handshake coupling */}
      <Hotspot id="handshake" position={[4.6, 3.6, 0]} beacon={[0.4, 1.1, 0]}>
        <mesh rotation={[0, 0, 0.9]}>
          <torusGeometry args={[0.45, 0.1, 12, 32]} />
          <Glow color="#ffd23e" intensity={2.5} />
        </mesh>
        <Sign text="101 Switching Protocols" position={[1.4, 0.9, 0]} size={0.15} color="#ffd23e" billboard />
      </Hotspot>

      {/* heartbeat */}
      <Hotspot id="heartbeat" position={[5, 3.45, 0]} beacon={[0, 1.6, 0]}>
        <Pulse />
        <mesh position={[0, 0.15, 0]}>
          <sphereGeometry args={[0.12, 12, 12]} />
          <Glow color="#ff5c8a" intensity={3} />
        </mesh>
      </Hotspot>

      {/* offline phone */}
      <Hotspot id="offline" position={[0, 0, -3]} beacon={[0, 3.6, 0]}>
        <group scale={0.8}>
          <Phone position={[0, 0, 0]} dark />
        </group>
        <Sign text="offline · zzz" position={[0, 3, 0]} size={0.2} color="#6a7590" billboard />
      </Hotspot>

      <Courier />
    </group>
  )
}
