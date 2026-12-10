import { useMemo } from 'react'
import * as THREE from 'three'
import { stations } from '../data/stations'
import { Bob, Glow, Hotspot, MessageBubble, Model, PathMover, Sign } from '../three/kit'

/** Each stop's Blender landmark on the roadmap: model, scale, height of its top, y turn. */
const LANDMARKS: Record<string, { name: string; scale: number; top: number; turn?: number; copies?: number }> = {
  server: { name: 'diner', scale: 0.5, top: 1.4 },
  api: { name: 'drivethru', scale: 0.55, top: 1.0 },
  auth: { name: 'scanner', scale: 0.5, top: 1.1 },
  database: { name: 'library', scale: 0.48, top: 1.2 },
  cache: { name: 'bottle', scale: 0.85, top: 0.9, copies: 3 },
  websockets: { name: 'tube', scale: 0.55, top: 1.25 },
  queue: { name: 'conveyor', scale: 0.48, top: 0.65 },
  loadbalancer: { name: 'tollbooth', scale: 0.46, top: 0.95 },
  containers: { name: 'ship', scale: 0.26, top: 0.75 },
  architecture: { name: 'castle', scale: 0.27, top: 1.3 },
  observability: { name: 'mission', scale: 0.5, top: 1.45 },
  scaling: { name: 'city', scale: 0.5, top: 1.4 },
  wrapped: { name: 'lockers', scale: 0.3, top: 1.0 },
  mcp: { name: 'powerstrip', scale: 0.55, top: 0.55 },
}

/** Landing: a winding neon road with a pylon per stop and the green message riding it. */
export default function JourneyScene() {
  const pts = useMemo(() => {
    const out: [number, number, number][] = []
    const n = stations.length
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      out.push([-10 + t * 20, 0, Math.sin(t * Math.PI * 2.2) * 4])
    }
    return out
  }, [])
  const road = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], 0.05, p[2])))
    return new THREE.TubeGeometry(c, 200, 0.12, 8, false)
  }, [pts])
  return (
    <group>
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[16, 64]} />
        <meshStandardMaterial color="#070c16" roughness={0.9} />
      </mesh>
      <gridHelper args={[32, 32, '#123', '#0d1726']} />
      <mesh geometry={road}>
        <Glow color="#22e39a" intensity={1.6} />
      </mesh>
      <PathMover points={pts.map((p) => [p[0], 0.8, p[2]] as [number, number, number])} closed={false} speed={2.2}>
        <group rotation={[0, -Math.PI / 2, 0]}>
          <MessageBubble scale={1.3} />
        </group>
      </PathMover>
      {stations.map((s, i) => {
        const lm = LANDMARKS[s.id] ?? { name: 'rack', scale: 0.4, top: 1 }
        const h = lm.top * 1.2 + 0.15
        return (
          <Hotspot key={s.id} id={s.id} position={pts[i]} beacon={[0, h + 1.1, 0]}>
            <mesh position={[0, 0.06, 0]}>
              <cylinderGeometry args={[0.72, 0.8, 0.12, 6]} />
              <meshStandardMaterial color="#0d1424" metalness={0.5} roughness={0.4} />
            </mesh>
            <group position={[0, 0.12, 0]} rotation={[0, lm.turn ?? 0, 0]}>
              {Array.from({ length: lm.copies ?? 1 }).map((_, k, all) => (
                <Model
                  key={k}
                  name={lm.name}
                  tint={s.accent}
                  scale={lm.scale * 1.2}
                  position={[(k - (all.length - 1) / 2) * 0.3, 0, 0]}
                />
              ))}
            </group>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.84, 0.95, 6]} />
              <Glow color={s.accent} intensity={1.5} />
            </mesh>
            <Bob amp={0.06} phase={i}>
              <Sign text={s.num === '+' ? '+' : s.num} position={[0, h + 0.35, 0]} size={0.3} color={s.accent} billboard />
            </Bob>
          </Hotspot>
        )
      })}
    </group>
  )
}
