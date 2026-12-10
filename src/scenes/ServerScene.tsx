import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Blink, Block, Bob, Glow, Hotspot, Matte, PathMover, Person, Platform, Sign } from '../three/kit'

const A = '#ffb547'

function Chef() {
  const arm = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (arm.current) arm.current.rotation.z = Math.sin(clock.elapsedTime * 6) * 0.5 - 0.6
  })
  return (
    <group>
      <Person
        color="#f4f4f8"
        hat={
          <group position={[0, 1.42, 0]}>
            <mesh>
              <cylinderGeometry args={[0.17, 0.17, 0.2, 16]} />
              <Matte color="#ffffff" />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <sphereGeometry args={[0.24, 16, 16]} />
              <Matte color="#ffffff" />
            </mesh>
          </group>
        }
      />
      <group ref={arm} position={[0.25, 0.85, 0.05]}>
        <mesh position={[0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.06, 0.4, 4, 8]} />
          <Matte color="#f4f4f8" />
        </mesh>
        {/* pan */}
        <group position={[0.55, 0, 0.1]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.18, 0.06, 20]} />
            <Matte color="#333" metal={0.8} rough={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <Glow color={A} intensity={3} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export default function ServerScene() {
  const ticketsPath: [number, number, number][] = [
    [-4.6, 1.25, 3],
    [-1, 1.25, 3],
    [1.5, 1.25, 3],
  ]
  return (
    <group>
      <Platform size={[13, 0.4, 10]} color={A} />
      {/* walls of the kitchen */}
      <Block size={[13, 3.5, 0.3]} position={[0, 1.75, -4.85]} color="#111a2b" />
      <Block size={[0.3, 3.5, 10]} position={[-6.35, 1.75, 0]} color="#0f1726" />

      {/* the machine: oven-rack server */}
      <Hotspot id="oven" position={[-4.2, 0, -3.6]} beacon={[0, 3.6, 0]}>
        <Block size={[2, 3.2, 1.2]} position={[0, 1.6, 0]} color="#151d2e" edge={A} metal={0.6} rough={0.3} />
        {Array.from({ length: 7 }).map((_, i) => (
          <group key={i} position={[0, 0.45 + i * 0.4, 0.61]}>
            <mesh>
              <boxGeometry args={[1.7, 0.28, 0.02]} />
              <Matte color="#0a101c" />
            </mesh>
            {[0, 1, 2].map((j) => (
              <Blink key={j} position={[-0.7 + j * 0.15, 0, 0.03]} color={j === 2 ? A : '#22e39a'} rate={2 + i + j} phase={i * j} />
            ))}
          </group>
        ))}
      </Hotspot>

      {/* the chef = the app */}
      <Hotspot id="chef" position={[-0.5, 0, -0.6]} beacon={[0, 2.9, 0]}>
        <group scale={1.3}>
          <Chef />
        </group>
      </Hotspot>
      {/* stove */}
      <Block size={[2.4, 0.9, 1]} position={[0.6, 0.45, -1.4]} color="#202a3d" edge="#3a4a66" />
      {[-0.2, 0.6, 1.4].map((x, i) => (
        <mesh key={i} position={[x, 0.92, -1.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.15, 0.24, 24]} />
          <Glow color={i === 1 ? '#ff5a2a' : '#5a2a1a'} intensity={i === 1 ? 3 : 0.6} />
        </mesh>
      ))}

      {/* the pass-through window = port */}
      <Hotspot id="window" position={[0, 0, 2.2]} beacon={[2.4, 1.6, 0]}>
        <Block size={[7, 1, 0.8]} position={[0, 0.5, 0]} color="#1c2539" edge={A} />
        <mesh position={[0, 1.02, 0.38]}>
          <boxGeometry args={[7, 0.04, 0.04]} />
          <Glow color={A} intensity={1.5} />
        </mesh>
        <Sign text="PORT :443" position={[2.4, 0.55, 0.42]} size={0.3} color={A} />
      </Hotspot>
      {/* order tickets arriving at the window */}
      {[0, 0.33, 0.66].map((o) => (
        <PathMover key={o} points={ticketsPath} closed={false} speed={1.2} offset={o} face={false}>
          <mesh rotation={[-Math.PI / 2.4, 0, 0]}>
            <planeGeometry args={[0.4, 0.55]} />
            <meshStandardMaterial color="#fff6e0" side={THREE.DoubleSide} emissive="#fff6e0" emissiveIntensity={0.4} />
          </mesh>
        </PathMover>
      ))}

      {/* language spice jars */}
      <Hotspot id="jars" position={[3.6, 0, -3.9]} beacon={[0, 2.8, 0.3]}>
        <Block size={[3.6, 0.15, 0.7]} position={[0, 1.6, 0]} color="#3a2a1a" />
        {[
          ['Java', '#f89820'],
          ['Go', '#00add8'],
          ['Py', '#ffd43b'],
          ['JS', '#f7df1e'],
        ].map(([name, c], i) => (
          <group key={name} position={[-1.3 + i * 0.86, 1.95, 0]}>
            <mesh>
              <cylinderGeometry args={[0.22, 0.22, 0.55, 20]} />
              <meshPhysicalMaterial color="#cfe8ff" transmission={0.6} roughness={0.15} thickness={0.3} />
            </mesh>
            <mesh position={[0, 0.32, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.1, 20]} />
              <Glow color={c} intensity={1.4} />
            </mesh>
            <Sign text={name} position={[0, 0, 0.26]} size={0.15} color="#0b1220" />
          </group>
        ))}
      </Hotspot>

      {/* framework recipe books */}
      <Hotspot id="books" position={[4, 0, -0.6]} beacon={[0, 2.1, 0]}>
        <Block size={[1.8, 0.9, 1.2]} position={[0, 0.45, 0]} color="#2a2018" />
        {[
          ['Spring', '#6db33f'],
          ['FastAPI', '#05998b'],
          ['Express', '#cccccc'],
        ].map(([n, c], i) => (
          <group key={n} position={[-0.5 + i * 0.5, 1.25, 0]} rotation={[0, 0, (i - 1) * 0.12]}>
            <Block size={[0.32, 0.7, 0.9]} color={c} radius={0.03} />
            <Sign text={n} position={[0.17, 0, 0]} rotation={[0, Math.PI / 2, Math.PI / 2]} size={0.11} color="#0b1220" />
          </group>
        ))}
      </Hotspot>

      {/* neon OPEN sign */}
      <Hotspot id="sign" position={[-3.5, 0, 2.2]} beacon={[0, 3.3, 0]}>
        <Bob amp={0.04}>
          <group position={[0, 2.75, 0]}>
            <Block size={[1.8, 0.7, 0.1]} color="#0a0f1a" />
            <Sign text="OPEN 24/7" position={[0, 0, 0.08]} size={0.26} color="#ff3d6e" />
          </group>
        </Bob>
      </Hotspot>

      <pointLight position={[0.6, 2, -1]} intensity={8} color="#ff7a3a" distance={6} />
    </group>
  )
}
