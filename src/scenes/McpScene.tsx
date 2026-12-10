import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Bob, Glow, Hotspot, Matte, Platform, Sign } from '../three/kit'

const A = '#ffa3f5'

function Robot() {
  const eye = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (eye.current) eye.current.scale.y = Math.sin(clock.elapsedTime * 0.9) > 0.97 ? 0.1 : 1
  })
  return (
    <group>
      <mesh position={[0, 0.8, 0]}>
        <capsuleGeometry args={[0.55, 0.7, 8, 16]} />
        <Matte color="#e8ecf4" metal={0.4} rough={0.25} />
      </mesh>
      <group position={[0, 2.1, 0]}>
        <Block size={[1.3, 0.9, 0.9]} color="#e8ecf4" radius={0.25} metal={0.4} rough={0.25} />
        <mesh position={[0, 0, 0.46]}>
          <planeGeometry args={[1, 0.55]} />
          <Matte color="#0a0f1a" />
        </mesh>
        <group ref={eye} position={[0, 0, 0.47]}>
          <mesh position={[-0.22, 0, 0]}>
            <circleGeometry args={[0.09, 16]} />
            <Glow color={A} intensity={3} />
          </mesh>
          <mesh position={[0.22, 0, 0]}>
            <circleGeometry args={[0.09, 16]} />
            <Glow color={A} intensity={3} />
          </mesh>
        </group>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.35, 6]} />
          <Matte color="#999" />
        </mesh>
        <mesh position={[0, 0.82, 0]}>
          <sphereGeometry args={[0.09, 12, 12]} />
          <Glow color={A} intensity={3} />
        </mesh>
      </group>
    </group>
  )
}

function Pulses({ curve }: { curve: THREE.Curve<THREE.Vector3> }) {
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (m) curve.getPointAt((clock.elapsedTime * 0.35 + i / 4) % 1, m.position)
    })
  })
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el }}>
          <sphereGeometry args={[0.1, 10, 10]} />
          <Glow color="#ffffff" intensity={4} />
        </mesh>
      ))}
    </>
  )
}

function Gadget({ x, kind, label, color }: { x: number; kind: 'git' | 'db' | 'files' | 'chat'; label: string; color: string }) {
  return (
    <group position={[x, 0, 0]}>
      {/* prongs into socket */}
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[0.35, 0.25, 0.35]} />
        <Matte color="#222" />
      </mesh>
      <Bob amp={0.05} phase={x}>
        <group position={[0, 1.25, 0]}>
          {kind === 'git' && (
            <mesh>
              <octahedronGeometry args={[0.5]} />
              <Glow color={color} intensity={1} />
            </mesh>
          )}
          {kind === 'db' && (
            <group>
              {[0, 1, 2].map((i) => (
                <mesh key={i} position={[0, -0.3 + i * 0.3, 0]}>
                  <cylinderGeometry args={[0.4, 0.4, 0.24, 24]} />
                  <Glow color={color} intensity={0.9} />
                </mesh>
              ))}
            </group>
          )}
          {kind === 'files' && (
            <group>
              <Block size={[0.9, 0.65, 0.12]} color={color} radius={0.04} />
              <Block size={[0.35, 0.15, 0.12]} position={[-0.25, 0.38, 0]} color={color} radius={0.04} />
            </group>
          )}
          {kind === 'chat' && (
            <group>
              <Block size={[0.9, 0.6, 0.2]} color={color} radius={0.12} />
              <mesh position={[-0.25, -0.38, 0]} rotation={[0, 0, Math.PI / 4]}>
                <boxGeometry args={[0.18, 0.18, 0.18]} />
                <Glow color={color} intensity={0.9} />
              </mesh>
            </group>
          )}
        </group>
      </Bob>
      <Sign text={label} position={[0, 2.15, 0]} size={0.18} color={color} billboard />
    </group>
  )
}

export default function McpScene() {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.6, 1.2, 0.5),
        new THREE.Vector3(-4, 0.1, 1.6),
        new THREE.Vector3(-2.6, 0.1, 1.8),
        new THREE.Vector3(-2, 0.45, 1),
      ]),
    [],
  )
  const cable = useMemo(() => new THREE.TubeGeometry(curve, 48, 0.07, 8, false), [curve])
  return (
    <group>
      <Platform size={[14, 0.4, 9]} color={A} />

      <Hotspot id="robot" position={[-5, 0, 0]} beacon={[0, 3.6, 0]}>
        <Robot />
        <Sign text="AI app (host)" position={[0, 3.05, 0]} size={0.2} color={A} billboard />
      </Hotspot>

      {/* cable and universal plug */}
      <mesh geometry={cable}>
        <Matte color="#2a2a3a" />
      </mesh>
      <Pulses curve={curve} />
      <Hotspot id="plug" position={[-2, 0.45, 1]} beacon={[0, 1.2, 0]}>
        <Block size={[0.5, 0.4, 0.5]} color="#3a3048" edge={A} />
        <Sign text="MCP" position={[0, 0, 0.27]} size={0.15} color={A} />
      </Hotspot>

      {/* the power strip */}
      <Hotspot id="strip" position={[1.4, 0, 1]} beacon={[-2.6, 1.3, 0.6]}>
        <Block size={[7.6, 0.4, 1]} position={[0, 0.2, 0]} color="#e8ecf4" radius={0.15} />
        {[-2.4, -0.8, 0.8, 2.4].map((x) => (
          <mesh key={x} position={[x, 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.28, 24]} />
            <Matte color="#cfd5e0" />
          </mesh>
        ))}
        <mesh position={[0, 0.2, 0.51]}>
          <boxGeometry args={[7.2, 0.04, 0.01]} />
          <Glow color={A} intensity={2} />
        </mesh>
      </Hotspot>

      {/* tools plugged in = servers */}
      <Hotspot id="tools" position={[1.4, 0, 1]} beacon={[0, 3, -0.4]}>
        <Gadget x={-2.4} kind="git" label="GitHub server" color="#c58bff" />
        <Gadget x={-0.8} kind="db" label="Postgres server" color="#7c8cff" />
        <Gadget x={0.8} kind="files" label="Files server" color="#ffd23e" />
        <Gadget x={2.4} kind="chat" label="Slack server" color="#22e39a" />
      </Hotspot>

      {/* safety switch */}
      <Hotspot id="switch" position={[5.6, 0, 1]} beacon={[0, 1.6, 0]}>
        <Block size={[0.8, 0.5, 0.8]} position={[0, 0.25, 0]} color="#3a1a22" edge="#ff3355" />
        <group position={[0, 0.55, 0]} rotation={[0, 0, 0.4]}>
          <Block size={[0.2, 0.3, 0.3]} color="#ff3355" radius={0.05} />
        </group>
        <Sign text="ask before acting" position={[0, 1.1, 0]} size={0.15} color="#ff7a8a" billboard />
      </Hotspot>

      {/* the bag of old adapters, for contrast */}
      <group position={[-1, 0, -2.8]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <group key={i} position={[(i - 2) * 0.55, 0.2 + (i % 2) * 0.15, (i % 3) * 0.2]} rotation={[0.4 * i, i, 0.3]}>
            <Block size={[0.4, 0.3, 0.3]} color="#4a4a58" radius={0.05} />
          </group>
        ))}
        <Sign text="before MCP: one custom adapter per tool" position={[0, 1.1, 0]} size={0.17} color="#8a8aa0" billboard />
      </group>
    </group>
  )
}
