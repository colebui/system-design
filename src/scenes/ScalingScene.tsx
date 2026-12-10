import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Block, Glow, Hotspot, Model, PathMover, Person, Platform, Sign, Spin, useStation } from '../three/kit'

const A = '#8cff5a'
type V3 = [number, number, number]

/** Grows in when the level reaches `from`, shrinks away after `to`. */
function Appear({ from, to = 99, children, position }: { from: number; to?: number; children: ReactNode; position?: V3 }) {
  const { level } = useStation()
  const ref = useRef<THREE.Group>(null)
  const on = level >= from && level <= to
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const s = THREE.MathUtils.damp(g.scale.x, on ? 1 : 0.001, 7, dt)
    g.scale.setScalar(s)
    g.visible = s > 0.01
  })
  return (
    <group ref={ref} position={position} scale={0.001}>
      {children}
    </group>
  )
}

/** Slides to a level-dependent position. */
function Slide({ at, children }: { at: (level: number) => V3; children: ReactNode }) {
  const { level } = useStation()
  const ref = useRef<THREE.Group>(null)
  const target = at(level)
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    g.position.x = THREE.MathUtils.damp(g.position.x, target[0], 4, dt)
    g.position.y = THREE.MathUtils.damp(g.position.y, target[1], 4, dt)
    g.position.z = THREE.MathUtils.damp(g.position.z, target[2], 4, dt)
  })
  return (
    <group ref={ref} position={target}>
      {children}
    </group>
  )
}

function Db({ color = '#7c8cff', label }: { color?: string; label?: string }) {
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.3 + i * 0.42, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 0.34, 32]} />
          <meshStandardMaterial color="#141a33" emissive={color} emissiveIntensity={0.5} metalness={0.5} roughness={0.3} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.48 + i * 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.56, 32]} />
          <Glow color={color} intensity={2} />
        </mesh>
      ))}
      {label && <Sign text={label} position={[0, 1.75, 0]} size={0.22} color={color} billboard />}
    </group>
  )
}

function Problem({ level, text, position }: { level: number; text: string; position: V3 }) {
  return (
    <Appear from={level} to={level} position={position}>
      <Sign text={'⚠ ' + text} position={[0, 0, 0]} size={0.2} color="#ff5c6e" billboard />
    </Appear>
  )
}

function Globe() {
  const pins: [number, number][] = [
    [0.6, 1.2],
    [0.2, 2.4],
    [-0.4, 3.6],
    [0.9, 4.6],
    [-0.2, 5.5],
    [0.5, 0.2],
    [-0.7, 2.0],
  ]
  return (
    <group>
      <Spin speed={0.25}>
        <mesh>
          <sphereGeometry args={[1.1, 40, 40]} />
          <meshStandardMaterial color="#0b2a4a" emissive="#0d3b66" emissiveIntensity={0.6} roughness={0.5} />
        </mesh>
        <mesh>
          <sphereGeometry args={[1.12, 24, 16]} />
          <meshBasicMaterial color="#3ee6ff" wireframe transparent opacity={0.18} />
        </mesh>
        {pins.map(([lat, lon], i) => {
          const v = new THREE.Vector3().setFromSphericalCoords(1.15, Math.PI / 2 - lat, lon)
          return (
            <mesh key={i} position={v}>
              <sphereGeometry args={[0.07, 10, 10]} />
              <Glow color={A} intensity={4} />
            </mesh>
          )
        })}
      </Spin>
      <mesh position={[0, -1.25, 0]}>
        <cylinderGeometry args={[0.5, 0.7, 0.3, 24]} />
        <meshStandardMaterial color="#1b2640" metalness={0.6} />
      </mesh>
    </group>
  )
}

/** Request dots that follow the path the current level gives them. */
function Traffic() {
  const { level } = useStation()
  const paths = useMemo(() => {
    const out: V3[][] = []
    const serverZ = level >= 3 ? [-3.2, -1.6, 0, 1.6, 3.2] : [0]
    serverZ.forEach((z) => {
      const p: V3[] = [[-6.5, 0.6, 0]]
      if (level >= 3) p.push([-3.4, 0.6, 0])
      p.push([0, 0.6, z])
      if (level >= 4) p.push([2.2, 0.6, -2.6])
      else if (level >= 2) p.push([4.2, 0.6, level >= 7 ? (z < 0 ? -1.6 : 1.6) : 0])
      out.push(p)
    })
    return out
  }, [level])
  return (
    <group key={level}>
      {paths.map((p, i) =>
        [0, 0.5].map((o) => (
          <PathMover key={`${i}${o}`} points={p} closed={false} speed={2.4} offset={o + i * 0.13} face={false}>
            <mesh>
              <sphereGeometry args={[0.09, 10, 10]} />
              <Glow color="#ffffff" intensity={3} />
            </mesh>
          </PathMover>
        )),
      )}
    </group>
  )
}

export default function ScalingScene() {
  const { level } = useStation()
  const crowd = level >= 6 ? 18 : level >= 3 ? 12 : level >= 2 ? 6 : 3
  return (
    <group>
      <Platform size={[17, 0.4, 11]} color={A} />
      <Sign text={`LEVEL ${Math.min(level, 7)}`} position={[-5.4, 0.05, 4.7]} rotation={[-Math.PI / 2, 0, 0]} size={0.6} color={A} />

      {/* the crowd */}
      <Hotspot id="users" position={[-6.8, 0, 0]} beacon={[0, 2.2, 0]}>
        {Array.from({ length: 18 }).map((_, i) => (
          <Appear key={i} from={1} to={i < crowd ? 99 : -1} position={[(i % 3) * 0.6 - 0.6, 0, Math.floor(i / 3) * 0.75 - 2]}>
            <group rotation={[0, Math.PI / 2, 0]}>
              <Person color={['#4a7bd0', '#d0884a', '#7a4ad0', '#4ad09a', '#d04a7a'][i % 5]} scale={0.6} />
            </group>
          </Appear>
        ))}
      </Hotspot>

      <Traffic />

      {/* level 1: the one server (database and files inside it until level 2) */}
      <Hotspot id="l1" position={[0, 0, 0]} beacon={[0, 2.6, 0]}>
        <group scale={0.6}>
          <Model name="rack" />
        </group>
      </Hotspot>
      <Problem level={1} text="code + database fight for one CPU" position={[0, 3.2, 0]} />

      {/* levels 3+: four more copies */}
      {[-3.2, -1.6, 1.6, 3.2].map((z) => (
        <Appear key={z} from={3} position={[0, 0, z]}>
          <group scale={0.6}>
            <Model name="rack" />
          </group>
        </Appear>
      ))}
      <Problem level={2} text="one app server can't answer everyone" position={[0, 3.2, 0]} />

      {/* the database: inside the server at level 1, its own machine from level 2, split at 7 */}
      <Hotspot id="l2" beacon={[4.2, 2.6, 0]}>
        <Slide at={(l) => (l >= 7 ? [4.2, 0, -1.6] : l >= 2 ? [4.2, 0, 0] : [0, 1.95, 0])}>
          <group scale={level >= 2 ? 1 : 0.45}>
            <Db label={level >= 7 ? 'A–M' : level >= 2 ? 'database' : undefined} />
          </group>
        </Slide>
        <Appear from={2}>
          <Block size={[1.6, 0.12, 1.6]} position={[4.2, 0.06, level >= 7 ? -1.6 : 0]} color="#1b2640" edge="#7c8cff" />
        </Appear>
      </Hotspot>
      <Problem level={3} text="5 copies hammer one database" position={[4.2, 2.9, 0]} />

      {/* level 3: load balancer */}
      <Appear from={3}>
      <Hotspot id="l3" position={[-3.4, 0, 0]} beacon={[0, 2.8, 0]}>
        <Appear from={3}>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.25, 0.4, 1.8, 16]} />
            <meshStandardMaterial color="#1b2640" metalness={0.6} />
          </mesh>
          <mesh position={[0, 2, 0]}>
            <cylinderGeometry args={[0.6, 0.45, 0.5, 16]} />
            <meshPhysicalMaterial color="#ffd23e" emissive="#ffd23e" emissiveIntensity={0.6} transmission={0.4} />
          </mesh>
        </Appear>
      </Hotspot>
      </Appear>

      {/* level 4: cache */}
      <Appear from={4}>
      <Hotspot id="l4" position={[2.2, 0, -2.6]} beacon={[0, 2.2, 0]}>
        <Appear from={4}>
          <Block size={[0.9, 0.9, 0.9]} position={[0, 0.6, 0]} color="#c22b35" edge="#ff7a7a" radius={0.12} />
          <mesh position={[0, 0.6, 0.46]}>
            <planeGeometry args={[0.5, 0.35]} />
            <Glow color="#ffd0d0" intensity={1.5} />
          </mesh>
          <Sign text="Redis · <1 ms" position={[0, 1.45, 0]} size={0.18} color="#ff7a7a" billboard />
        </Appear>
      </Hotspot>
      </Appear>
      <Problem level={4} text="slow jobs make users wait" position={[0, 3.2, 0]} />

      {/* level 5: queue + worker */}
      <Appear from={5}>
      <Hotspot id="l5" position={[2.6, 0, 3.6]} beacon={[0, 2.2, 0]}>
        <Appear from={5}>
          <Block size={[2.6, 0.2, 0.7]} position={[0, 0.5, 0]} color="#22262f" edge="#ff8a3d" />
          {[0, 0.33, 0.66].map((o) => (
            <PathMover key={o} points={[[-1.2, 0.75, 0], [1.1, 0.75, 0]]} closed={false} speed={0.8} offset={o} face={false}>
              <Block size={[0.3, 0.25, 0.3]} color="#ff8a3d" radius={0.04} />
            </PathMover>
          ))}
          <group position={[1.8, 0, 0]} rotation={[0, -Math.PI / 2, 0]} scale={0.75}>
            <Model name="worker" animate={(root, t) => {
              const arm = root.getObjectByName('Arm')
              if (arm) arm.rotation.x = Math.sin(t * 3) * 0.5 - 0.2
            }} />
          </group>
          <Sign text="email · resize photo" position={[0, 1.35, 0]} size={0.17} color="#ff8a3d" billboard />
        </Appear>
      </Hotspot>
      </Appear>
      <Problem level={5} text="Tokyo user ↔ Virginia server: images cross an ocean" position={[-5, 3, 0]} />

      {/* level 6: CDN */}
      <Appear from={6}>
      <Hotspot id="l6" position={[-5.6, 1.6, -4]} beacon={[0, 1.7, 0]}>
        <Appear from={6}>
          <Globe />
          <Sign text="CDN · edge copies in 300 cities" position={[0, 1.45, 0]} size={0.18} color={A} billboard />
        </Appear>
      </Hotspot>
      </Appear>
      <Problem level={6} text="the database runs out of room" position={[4.2, 2.9, 0]} />

      {/* level 7: shard 2 and the replicas */}
      <Appear from={7}>
      <Hotspot id="l7s" position={[4.2, 0, 1.6]} beacon={[0, 2.6, 0]}>
        <Appear from={7}>
          <Block size={[1.6, 0.12, 1.6]} position={[0, 0.06, 0]} color="#1b2640" edge="#c58bff" />
          <Db color="#c58bff" label="N–Z" />
        </Appear>
      </Hotspot>
      </Appear>
      <Appear from={7}>
      <Hotspot id="l7r" position={[6.6, 0, 0]} beacon={[0, 2.6, 0]}>
        <Appear from={7}>
          {[-1.6, 1.6].map((z) => (
            <group key={z} position={[0, 0, z]} scale={0.75}>
              <Db color={z < 0 ? '#7c8cff' : '#c58bff'} />
              <mesh position={[-1.5, 0.8, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.03, 0.03, 1.6, 6]} />
                <Glow color="#ffffff" intensity={1.2} opacity={0.6} />
              </mesh>
            </group>
          ))}
          <Sign text="read replicas" position={[0, 1.9, 0]} size={0.2} color="#cfd6ff" billboard />
        </Appear>
      </Hotspot>
      </Appear>
    </group>
  )
}
