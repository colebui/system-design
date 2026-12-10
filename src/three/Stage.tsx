import type { ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Stars } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'

/** The shared canvas: lights, stars, orbit camera and neon bloom. */
export default function Stage({
  children,
  camera,
  accent,
  autoRotate = false,
  onMiss,
}: {
  children: ReactNode
  camera: [number, number, number]
  accent: string
  autoRotate?: boolean
  onMiss?: () => void
}) {
  return (
    <div className="stage">
      <Canvas shadows dpr={[1, 2]} camera={{ position: camera, fov: 42, near: 0.1, far: 200 }} onPointerMissed={onMiss}>
        <color attach="background" args={['#04070d']} />
        <fog attach="fog" args={['#04070d', 22, 48]} />
        <hemisphereLight args={['#9fc4ff', '#0a0f1a', 0.6]} />
        <ambientLight intensity={0.25} />
        <directionalLight position={[6, 12, 6]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
        <pointLight position={[-8, 6, -6]} intensity={30} color={accent} distance={30} />
        <Stars radius={70} depth={30} count={2500} factor={3} saturation={0} fade speed={0.6} />
        {children}
        <OrbitControls
          makeDefault
          enableDamping
          enablePan={false}
          minDistance={6}
          maxDistance={30}
          maxPolarAngle={Math.PI / 2.15}
          target={[0, 1, 0]}
          autoRotate={autoRotate}
          autoRotateSpeed={0.4}
        />
        <EffectComposer>
          <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.9} radius={0.7} />
          <Vignette eskil={false} offset={0.2} darkness={0.75} />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
