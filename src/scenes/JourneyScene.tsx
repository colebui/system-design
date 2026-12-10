import { useMemo } from 'react'
import * as THREE from 'three'
import { stations } from '../data/stations'
import { Glow, Hotspot, MessageBubble, PathMover, Sign } from '../three/kit'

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
        const h = 1.2 + (i % 3) * 0.5
        return (
          <Hotspot key={s.id} id={s.id} position={pts[i]} beacon={[0, h + 1.1, 0]}>
            <mesh position={[0, h / 2, 0]}>
              <cylinderGeometry args={[0.32, 0.42, h, 6]} />
              <meshStandardMaterial color="#111a2b" emissive={s.accent} emissiveIntensity={0.35} metalness={0.5} roughness={0.3} />
            </mesh>
            <mesh position={[0, h + 0.05, 0]}>
              <cylinderGeometry args={[0.45, 0.45, 0.1, 6]} />
              <Glow color={s.accent} intensity={2.5} />
            </mesh>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.6, 0.75, 6]} />
              <Glow color={s.accent} intensity={1.5} />
            </mesh>
            <Sign text={s.num === '+' ? '+' : s.num} position={[0, h + 0.45, 0]} size={0.32} color={s.accent} billboard />
          </Hotspot>
        )
      })}
    </group>
  )
}
