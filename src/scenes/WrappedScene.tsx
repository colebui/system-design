import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Appear, Block, Bob, Glow, Hotspot, Model, PathMover, Person, Platform, Sign, useStation } from '../three/kit'

const A = '#1db954'
type V3 = [number, number, number]

function Problem({ level, text, position }: { level: number; text: string; position: V3 }) {
  return (
    <Appear from={level} to={level} position={position}>
      <Sign text={'⚠ ' + text} position={[0, 0, 0]} size={0.2} color="#ff5c6e" billboard />
    </Appear>
  )
}

/** A listener with headphones, music notes rising off them. */
function Listener({ color, phase }: { color: string; phase: number }) {
  const note = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!note.current) return
    const k = (clock.elapsedTime * 0.6 + phase) % 1
    note.current.position.set(0.25 + Math.sin(k * 6) * 0.1, 1.5 + k * 1.2, 0)
    note.current.scale.setScalar(1 - k * 0.6)
  })
  return (
    <group>
      <Person color={color} scale={0.75} />
      <mesh position={[0, 1.0, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.14, 0.02, 8, 20, Math.PI]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.14, 0.93, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 0.05, 16]} />
          <Glow color={A} intensity={1.5} />
        </mesh>
      ))}
      <group ref={note}>
        <mesh>
          <sphereGeometry args={[0.06, 10, 10]} />
          <Glow color={A} intensity={3} />
        </mesh>
        <mesh position={[0.05, 0.12, 0]}>
          <boxGeometry args={[0.015, 0.24, 0.015]} />
          <Glow color={A} intensity={3} />
        </mesh>
      </group>
    </group>
  )
}

function Lake() {
  const days = ['Jan 1', 'Feb 9', 'Mar 14', 'Apr 30', 'Jun 2', 'Jul 21', 'Aug 8', 'Oct 3', 'Dec 1']
  return (
    <group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.2, 48]} />
        <meshStandardMaterial color="#06281a" emissive="#0a4a2c" emissiveIntensity={0.25} metalness={0.6} roughness={0.08} />
      </mesh>
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.15, 2.3, 48]} />
        <Glow color={A} intensity={1.6} />
      </mesh>
      {days.map((d, i) => {
        const a = (i / days.length) * Math.PI * 2
        const r = i % 2 ? 1.5 : 0.85
        return (
          <Bob key={d} amp={0.05} phase={i}>
            <group position={[Math.cos(a) * r, 0.15, Math.sin(a) * r]}>
              <Block size={[0.4, 0.22, 0.3]} color="#14352a" edge={A} radius={0.04} />
              <Sign text={d} position={[0, 0.3, 0]} size={0.12} color="#bff5d6" billboard />
            </group>
          </Bob>
        )
      })}
    </group>
  )
}

/** The year-end press: hums, but its progress bar crawls. */
function PressProgress() {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const k = ((clock.elapsedTime * 0.02) % 0.12) + 0.01
    ref.current.scale.x = k
    ref.current.position.x = -0.8 + k * 0.8
  })
  return (
    <group position={[0, 2.95, 0]}>
      <mesh>
        <boxGeometry args={[1.6, 0.14, 0.04]} />
        <meshStandardMaterial color="#20142e" />
      </mesh>
      <mesh ref={ref} position={[-0.8, 0, 0.03]}>
        <boxGeometry args={[1.6, 0.1, 0.02]} />
        <Glow color="#ffd23e" intensity={2.5} />
      </mesh>
      <Sign text="300,000,000,000 events · 2% · ETA days" position={[0, 0.3, 0]} size={0.14} color="#ffd23e" billboard />
    </group>
  )
}

function DayCounter() {
  const [day, setDay] = useState(1)
  const t = useRef(0)
  useFrame((_, dt) => {
    t.current += dt
    if (t.current > 0.12) {
      t.current = 0
      setDay((d) => (d % 365) + 1)
    }
  })
  return <Sign text={`Day ${day} / 365`} position={[2.8, 1.0, 0.3]} size={0.2} color={A} billboard />
}

export default function WrappedScene() {
  const { level } = useStation()
  return (
    <group position={[-0.8, 0, 0]}>
      <Platform size={[18, 0.4, 11]} color={A} />
      <Sign text="WRAPPED" position={[-5.8, 0.05, 4.8]} rotation={[-Math.PI / 2, 0, 0]} size={0.6} color={A} />

      {/* step 1: the interviewer's order board */}
      <Hotspot id="w1" position={[-6.6, 0, -3.8]} beacon={[0, 3.6, 0]}>
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 1.8, 8]} />
          <meshStandardMaterial color="#555" />
        </mesh>
        <group position={[0, 2.35, 0]} rotation={[0, 0.35, 0]}>
          <Block size={[3, 1.6, 0.12]} color="#0a1a12" edge={A} />
          <Sign text="REQUIREMENTS" position={[0, 0.55, 0.08]} size={0.18} color={A} />
          <Sign text="500M users" position={[-1.3, 0.2, 0.08]} size={0.2} color="#ffffff" anchorX="left" />
          <Sign text="1B plays / day ≈ 11.6k / s" position={[-1.3, -0.12, 0.08]} size={0.17} color="#ffffff" anchorX="left" />
          <Sign text="cutoff weeks before launch ✓" position={[-1.3, -0.45, 0.08]} size={0.17} color="#ffd23e" anchorX="left" />
        </group>
      </Hotspot>

      {/* step 2: listeners emitting play events */}
      <Appear from={2}>
        <Hotspot id="w2" position={[-6.6, 0, 0.8]} beacon={[0, 2.6, 0]}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <group key={i} position={[(i % 2) * 0.8 - 0.4, 0, Math.floor(i / 2) * 1.1 - 1.1]} rotation={[0, Math.PI / 2, 0]}>
              <Listener color={['#4a7bd0', '#d0884a', '#7a4ad0', '#4ad09a', '#d04a7a', '#3ee6ff'][i]} phase={i * 0.17} />
            </group>
          ))}
          <Bob amp={0.06}>
            <group position={[0.4, 2.1, 2.3]} rotation={[0, 0.6, 0]}>
              <Block size={[1.7, 0.8, 0.04]} color="#f4fff8" radius={0.03} />
              <Sign text="event_id: e-9f2c" position={[0, 0.22, 0.03]} size={0.11} color="#0a5a2a" />
              <Sign text="user_id: u_42  song_id: s_771" position={[0, 0, 0.03]} size={0.1} color="#333" />
              <Sign text="ms_played: 183000" position={[0, -0.22, 0.03]} size={0.11} color="#333" />
            </group>
          </Bob>
        </Hotspot>
      </Appear>
      <Problem level={2} text="11,600 writes/s would drown a SQL database" position={[-3, 2.6, 0.5]} />

      {/* step 3: queue and data lake */}
      <Appear from={3}>
        <Hotspot id="w3" position={[-3.4, 0, 0.6]} beacon={[0, 1.8, 0]}>
          <Block size={[3, 0.2, 0.7]} position={[0, 0.55, 0]} color="#22262f" edge={A} />
          {[0, 0.2, 0.4, 0.6, 0.8].map((o) => (
            <PathMover key={o} points={[[-1.4, 0.8, 0], [1.4, 0.8, 0]]} closed={false} speed={1.4} offset={o} face={false}>
              <Block size={[0.22, 0.22, 0.22]} color={A} radius={0.04} />
            </PathMover>
          ))}
          <Sign text="Kafka" position={[0, 0.25, 0.4]} size={0.18} color={A} />
        </Hotspot>
        <Hotspot id="w3l" position={[0.4, 0, 0.6]} beacon={[0, 1.6, 0]}>
          <Lake />
          <Sign text="data lake · one folder per day" position={[0, 0.9, 2.5]} size={0.17} color="#bff5d6" billboard />
        </Hotspot>
      </Appear>
      <Problem level={3} text="300 billion events by the cutoff" position={[0.4, 2.2, 0.6]} />

      {/* step 4: the giant year-end press */}
      <Appear from={4}>
        <Hotspot id="w4" position={[3.2, 0, -3.3]} beacon={[0, 3.6, 0]}>
          <group rotation={[0, Math.PI, 0]}>
            <Model name="press" animate={(root, t) => (root.position.y = Math.abs(Math.sin(t * 9)) * 0.015)} />
          </group>
          {level === 4 && <PressProgress />}
          {level > 4 && <Sign text="adds 365 daily summaries · minutes" position={[0, 2.95, 0]} size={0.15} color={A} billboard />}
        </Hotspot>
      </Appear>
      <Problem level={4} text="days of crunching, one shot to get it right" position={[3.2, 3.6, -1.6]} />

      {/* step 5: daily worker and the stack of daily summaries */}
      <Appear from={5}>
        <Hotspot id="w5" position={[-0.4, 0, 3.9]} beacon={[0, 2.9, 0]}>
          <PathMover points={[[-1, 0, 0], [1.4, 0, 0]]} speed={0.9}>
            <group scale={0.75}>
              <Model
                name="worker"
                animate={(root, t) => {
                  const arm = root.getObjectByName('Arm')
                  if (arm) arm.rotation.x = Math.sin(t * 3) * 0.4 - 0.2
                }}
              />
            </group>
          </PathMover>
          {Array.from({ length: 12 }).map((_, i) => (
            <Block key={i} size={[0.36, 0.08, 0.26]} position={[2.4 + (i % 3) * 0.42, 0.06 + Math.floor(i / 3) * 0.1, 0]} color={i % 2 ? '#1db954' : '#169c46'} radius={0.02} />
          ))}
          <DayCounter />
        </Hotspot>
      </Appear>
      <Problem level={5} text="200M people open it within hours" position={[6, 3.4, 0]} />

      {/* step 6: lockers keyed by user id */}
      <Appear from={6}>
        <Hotspot id="w6" position={[7.2, 0, -0.4]} beacon={[0, 3.4, 0]}>
          <group rotation={[0, -Math.PI / 2, 0]}>
            <Model name="lockers" />
          </group>
          <Sign text="key = user_id" position={[-0.5, 3.1, 0]} size={0.2} color={A} billboard />
        </Hotspot>
      </Appear>

      {/* step 7: the launch rush, extra counters and load-test dummies */}
      <Appear from={7}>
        <Hotspot id="w7" position={[5.2, 0, 3]} beacon={[0, 2.4, 0]}>
          {Array.from({ length: 14 }).map((_, i) => (
            <group key={i} position={[(i % 5) * 0.55 - 1.1, 0, Math.floor(i / 5) * 0.6 - 0.4]} rotation={[0, Math.PI / 2, 0]}>
              <Person color={['#4a7bd0', '#d0884a', '#7a4ad0', '#4ad09a', '#d04a7a'][i % 5]} scale={0.6} />
            </group>
          ))}
          {[-6.6, -0.6].map((z) => (
            <group key={z} position={[2.9, 0, z]} scale={0.45}>
              <Model name="rack" />
            </group>
          ))}
          <Sign text="pre-scaled before launch" position={[2.9, 1.9, -0.6]} size={0.16} color={A} billboard />
        </Hotspot>
        <Hotspot id="w7t" position={[5.4, 0, -4.2]} beacon={[0, 2, 0]}>
          {[0, 1, 2].map((i) => (
            <group key={i} position={[i * 0.5 - 0.5, 0, 0]}>
              <Person color="#ffd23e" scale={0.6} />
            </group>
          ))}
          <Sign text="load test" position={[0, 1.4, 0]} size={0.16} color="#ffd23e" billboard />
        </Hotspot>
      </Appear>
    </group>
  )
}
