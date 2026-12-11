import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Edges, Html, RoundedBox, Text, Billboard, useGLTF } from '@react-three/drei'
import * as THREE from 'three'

type V3 = [number, number, number]

// ---------- hotspot state shared by a scene and its side panel ----------
type StationCtx = {
  accent: string
  hovered: string | null
  selected: string | null
  setHovered: (id: string | null) => void
  select: (id: string | null) => void
  labels: Record<string, string>
  level: number
}
export const StationContext = createContext<StationCtx>({
  accent: '#3ee6ff',
  hovered: null,
  selected: null,
  setHovered: () => {},
  select: () => {},
  labels: {},
  level: 99,
})
export const useStation = () => useContext(StationContext)

/** Wrap any part of a scene: hovering lifts and labels it, clicking opens its lesson. */
export function Hotspot({
  id,
  children,
  position = [0, 0, 0],
  beacon = [0, 2, 0],
  rotation,
}: {
  id: string
  children: ReactNode
  position?: V3
  beacon?: V3
  rotation?: V3
}) {
  const { hovered, selected, setHovered, select, labels, accent } = useStation()
  const active = hovered === id || selected === id
  const inner = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!inner.current) return
    const t = active ? 1.05 : 1
    const s = THREE.MathUtils.damp(inner.current.scale.x, t, 10, dt)
    inner.current.scale.setScalar(s)
    inner.current.position.y = THREE.MathUtils.damp(inner.current.position.y, active ? 0.12 : 0, 10, dt)
  })
  return (
    <group
      position={position}
      rotation={rotation}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        setHovered(id)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(null)
        document.body.style.cursor = ''
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        select(id)
      }}
    >
      <group ref={inner}>{children}</group>
      <Beacon position={beacon} active={active} color={accent} />
      {(hovered === id || selected === id) && (
        <Html position={[beacon[0], beacon[1] + 0.55, beacon[2]]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className={'tag' + (selected === id ? ' tag-sel' : '')}>{labels[id]}</div>
        </Html>
      )}
    </group>
  )
}

function Beacon({ position, active, color }: { position: V3; active: boolean; color: string }) {
  const ref = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const phase = useMemo(() => Math.random() * 6, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase
    if (ref.current) {
      ref.current.rotation.y = t * 1.5
      ref.current.position.y = position[1] + Math.sin(t * 2) * 0.08
    }
    if (ring.current) {
      const k = (t * 0.7) % 1
      ring.current.scale.setScalar(0.4 + k * 1.2)
      ;(ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.6
    }
  })
  return (
    <group>
      <mesh ref={ref} position={position}>
        <octahedronGeometry args={[active ? 0.2 : 0.14]} />
        <meshBasicMaterial color={active ? '#ffffff' : color} toneMapped={false} />
      </mesh>
      <mesh ref={ring} position={position} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.28, 0.34, 32]} />
        <meshBasicMaterial color={color} transparent toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

// ---------- building blocks ----------
export function Glow({ color, intensity = 2, opacity = 1 }: { color: string; intensity?: number; opacity?: number }) {
  return (
    <meshStandardMaterial
      color={color}
      emissive={color}
      emissiveIntensity={intensity}
      toneMapped={false}
      transparent={opacity < 1}
      opacity={opacity}
    />
  )
}

export function Matte({ color = '#1a2233', rough = 0.6, metal = 0.2 }: { color?: string; rough?: number; metal?: number }) {
  return <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
}

/** A dark slab with neon edges, the floor most scenes stand on. */
export function Platform({ size = [12, 0.4, 12], color, position = [0, -0.2, 0] }: { size?: V3; color: string; position?: V3 }) {
  return (
    <group position={position}>
      <mesh receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color="#0b1220" roughness={0.9} />
        <Edges color={color} threshold={15} />
      </mesh>
      <gridHelper args={[Math.max(size[0], size[2]), Math.max(size[0], size[2]), color, '#16223a']} position={[0, size[1] / 2 + 0.002, 0]} scale={[size[0] / Math.max(size[0], size[2]), 1, size[2] / Math.max(size[0], size[2])]} />
    </group>
  )
}

export function Block({
  size,
  position = [0, 0, 0],
  color = '#1b2640',
  edge,
  radius = 0.06,
  rotation,
  rough = 0.6,
  metal = 0.2,
}: {
  size: V3
  position?: V3
  color?: string
  edge?: string
  radius?: number
  rotation?: V3
  rough?: number
  metal?: number
}) {
  return (
    <RoundedBox args={size} radius={Math.min(radius, Math.min(...size) / 2.01)} smoothness={3} position={position} rotation={rotation} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
      {edge && <Edges color={edge} threshold={20} />}
    </RoundedBox>
  )
}

export function Sign({
  text,
  position,
  size = 0.35,
  color = '#e8f1ff',
  rotation,
  billboard = false,
  anchorX = 'center',
}: {
  text: string
  position: V3
  size?: number
  color?: string
  rotation?: V3
  billboard?: boolean
  anchorX?: 'center' | 'left' | 'right'
}) {
  const t = (
    <Text fontSize={size} color={color} anchorX={anchorX} anchorY="middle" outlineWidth={size * 0.04} outlineColor="#05080f">
      {text}
      <meshBasicMaterial color={color} toneMapped={false} />
    </Text>
  )
  if (billboard)
    return (
      <Billboard position={position}>
        {t}
      </Billboard>
    )
  return (
    <group position={position} rotation={rotation}>
      {t}
    </group>
  )
}

/** A Blender-built model from public/models. `tint` recolors its "Tint" material;
 *  `animate` runs every frame with the model's root so named parts can move. */
export function Model({
  name,
  tint,
  opacity,
  position,
  rotation,
  scale,
  animate,
}: {
  name: string
  tint?: string
  opacity?: number
  position?: V3
  rotation?: V3
  scale?: number | V3
  animate?: (root: THREE.Object3D, t: number) => void
}) {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/${name}.glb`)
  const root = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = true
      m.receiveShadow = true
      const mat = m.material as THREE.MeshStandardMaterial
      if (mat.name.startsWith('Tint') && (tint || opacity !== undefined)) {
        const t = mat.clone()
        if (tint) {
          t.color.set(tint)
          if (t.emissiveIntensity > 0 && t.emissive.getHex() !== 0) t.emissive.set(tint)
        }
        if (opacity !== undefined) {
          t.transparent = true
          t.opacity = opacity
          t.emissiveIntensity *= opacity * 0.3
        }
        m.material = t
      }
    })
    return c
  }, [scene, tint, opacity])
  useFrame(({ clock }) => {
    if (animate) animate(root, clock.elapsedTime)
  })
  return <primitive object={root} position={position} rotation={rotation} scale={scale} />
}

export const MODELS = ['person', 'chef', 'car', 'rack', 'robot', 'worker', 'ship', 'container', 'castle', 'bottle', 'lockers', 'press', 'diner', 'drivethru', 'scanner', 'library', 'tube', 'conveyor', 'tollbooth', 'mission', 'city', 'powerstrip']
MODELS.forEach((n) => useGLTF.preload(`${import.meta.env.BASE_URL}models/${n}.glb`))

/** A little person (Blender model), shirt colored by `color`. */
export function Person({ color = '#9fb4d9', position = [0, 0, 0], scale = 1, hat }: { color?: string; position?: V3; scale?: number; hat?: ReactNode }) {
  return (
    <group position={position} scale={scale}>
      <Model name="person" tint={color} />
      {hat}
    </group>
  )
}

/** Moves its children along a loop of points at a steady speed. */
export function PathMover({
  points,
  speed = 1,
  offset = 0,
  closed = true,
  children,
  face = true,
}: {
  points: V3[]
  speed?: number
  offset?: number
  closed?: boolean
  children: ReactNode
  face?: boolean
}) {
  const ref = useRef<THREE.Group>(null)
  const curve = useMemo(() => {
    const pts = points.map((p) => new THREE.Vector3(...p))
    return pts.length === 2 && !closed
      ? new THREE.LineCurve3(pts[0], pts[1])
      : new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0.5)
  }, [points, closed])
  const len = useMemo(() => curve.getLength(), [curve])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    if (!ref.current) return
    const u = (((clock.elapsedTime * speed) / len + offset) % 1 + 1) % 1
    curve.getPointAt(u, ref.current.position)
    if (face) {
      curve.getPointAt((u + 0.002) % 1, tmp)
      tmp.y = ref.current.position.y
      ref.current.lookAt(tmp)
    }
  })
  return <group ref={ref}>{children}</group>
}

/** Small glowing chat bubble, the reel's "green message". */
export function MessageBubble({ color = '#22e39a', scale = 1 }: { color?: string; scale?: number }) {
  return (
    <group scale={scale}>
      <RoundedBox args={[0.6, 0.38, 0.12]} radius={0.06}>
        <Glow color={color} intensity={2.2} />
      </RoundedBox>
      <mesh position={[-0.18, -0.24, 0]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.12, 0.12, 0.1]} />
        <Glow color={color} intensity={2.2} />
      </mesh>
    </group>
  )
}

/** Gentle up-down bob. */
export function Bob({ children, amp = 0.1, speed = 2, phase = 0 }: { children: ReactNode; amp?: number; speed?: number; phase?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * speed + phase) * amp
  })
  return <group ref={ref}>{children}</group>
}

/** Spins on Y. */
export function Spin({ children, speed = 1 }: { children: ReactNode; speed?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * speed
  })
  return <group ref={ref}>{children}</group>
}

/** Blinking LED. */
export function Blink({ position, color, rate = 3, phase = 0, size = 0.05 }: { position: V3; color: string; rate?: number; phase?: number; size?: number }) {
  const ref = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (ref.current) ref.current.emissiveIntensity = Math.sin(clock.elapsedTime * rate + phase) > 0 ? 3 : 0.3
  })
  return (
    <mesh position={position}>
      <sphereGeometry args={[size, 8, 8]} />
      <meshStandardMaterial ref={ref} color={color} emissive={color} toneMapped={false} />
    </mesh>
  )
}

export function useToggle(init = false) {
  const [v, set] = useState(init)
  return [v, () => set((x) => !x)] as const
}

/** Grows in when the level reaches `from`, shrinks away after `to`. */
export function Appear({ from, to = 99, children, position }: { from: number; to?: number; children: ReactNode; position?: V3 }) {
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
export function Slide({ at, children }: { at: (level: number) => V3; children: ReactNode }) {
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

