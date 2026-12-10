import { Suspense, lazy, useEffect, useMemo, useState, type ComponentType, type LazyExoticComponent } from 'react'
import { stations, type Station } from './data/stations'
import { StationContext } from './three/kit'
import Stage from './three/Stage'
import JourneyScene from './scenes/JourneyScene'

const scenes: Record<string, LazyExoticComponent<ComponentType>> = {
  server: lazy(() => import('./scenes/ServerScene')),
  api: lazy(() => import('./scenes/ApiScene')),
  auth: lazy(() => import('./scenes/AuthScene')),
  database: lazy(() => import('./scenes/DatabaseScene')),
  cache: lazy(() => import('./scenes/CacheScene')),
  websockets: lazy(() => import('./scenes/WebSocketScene')),
  queue: lazy(() => import('./scenes/QueueScene')),
  loadbalancer: lazy(() => import('./scenes/LoadBalancerScene')),
  containers: lazy(() => import('./scenes/ContainersScene')),
  architecture: lazy(() => import('./scenes/ArchitectureScene')),
  observability: lazy(() => import('./scenes/ObservabilityScene')),
  scaling: lazy(() => import('./scenes/ScalingScene')),
  wrapped: lazy(() => import('./scenes/WrappedScene')),
  mcp: lazy(() => import('./scenes/McpScene')),
}

function useHashRoute() {
  const read = () => window.location.hash.replace(/^#\/?/, '')
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => setRoute(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
const go = (id: string) => {
  window.location.hash = id ? '/' + id : ''
}

export default function App() {
  const route = useHashRoute()
  const index = stations.findIndex((s) => s.id === route)
  return index >= 0 ? <StationView key={route} station={stations[index]} index={index} /> : <Landing />
}

// ---------------------------------------------------------------- landing
function Landing() {
  const [hovered, setHovered] = useState<string | null>(null)
  const labels = useMemo(() => Object.fromEntries(stations.map((s) => [s.id, `${s.num === '+' ? 'Bonus' : s.num} · ${s.name}: ${s.scene}`])), [])
  return (
    <div className="page">
      <StationContext.Provider value={{ accent: '#22e39a', hovered, selected: null, setHovered, select: (id) => id && go(id), labels, level: 99 }}>
        <Stage camera={[0, 12, 16]} accent="#22e39a" autoRotate>
          <JourneyScene />
        </Stage>
      </StationContext.Provider>
      <div className="hero">
        <div className="eyebrow">BACKEND ROADMAP</div>
        <h1>
          Follow one message
          <br />
          through the backend.
        </h1>
        <p>
          You hit send on a chat app. Twelve stops later, it lands on your friend's phone. Each stop is a little 3D world: a kitchen, a
          drive-thru, an airport checkpoint, a library. Hover anything glowing, click to learn what it really is.
        </p>
        <div className="hero-actions">
          <button className="btn primary" onClick={() => go(stations[0].id)}>
            Start the journey →
          </button>
          <a className="btn ghost" href="#stops">
            All stops
          </a>
        </div>
      </div>
      <div className="stops" id="stops">
        {stations.map((s) => (
          <button
            key={s.id}
            className={'stop' + (hovered === s.id ? ' hot' : '')}
            style={{ ['--c' as string]: s.accent }}
            onClick={() => go(s.id)}
            onMouseEnter={() => setHovered(s.id)}
            onMouseLeave={() => setHovered(null)}
          >
            <span className="stop-num">{s.num === '+' ? 'BONUS' : s.num}</span>
            <span className="stop-name">{s.name}</span>
            <span className="stop-scene">{s.scene}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- station
function StationView({ station, index }: { station: Station; index: number }) {
  const [hovered, setHovered] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [level, setLevel] = useState(1)
  const [playing, setPlaying] = useState(false)
  const levels = station.levels
  const select = (id: string | null) => {
    setSelected(id)
    const h = station.hotspots.find((x) => x.id === id)
    if (h?.level) setLevel(h.level)
  }
  const goLevel = (n: number) => {
    setLevel(n)
    setSelected(station.hotspots.find((h) => h.level === n)?.id ?? null)
  }
  useEffect(() => {
    if (!playing || !levels) return
    const t = setTimeout(() => {
      if (level >= levels.length) setPlaying(false)
      else goLevel(level + 1)
    }, 3800)
    return () => clearTimeout(t)
  })
  const labels = useMemo(() => Object.fromEntries(station.hotspots.map((h) => [h.id, h.label])), [station])
  const Scene = scenes[station.id]
  const prev = stations[index - 1]
  const next = stations[index + 1]
  const sel = station.hotspots.find((h) => h.id === selected)
  const seen = useSeen(station.id, selected)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && next) go(next.id)
      if (e.key === 'ArrowLeft') go(prev ? prev.id : '')
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [prev, next])

  return (
    <div className="page station" style={{ ['--c' as string]: station.accent }}>
      <StationContext.Provider value={{ accent: station.accent, hovered, selected, setHovered, select, labels, level: levels ? level : 99 }}>
        <Stage camera={station.camera} accent={station.accent} onMiss={() => setSelected(null)}>
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        </Stage>
      </StationContext.Provider>

      <header className="topbar">
        <button className="home" onClick={() => go('')}>
          ← Roadmap
        </button>
        <div className="track">
          {stations.map((s, i) => (
            <button key={s.id} title={s.name} className={'dot' + (i === index ? ' on' : i < index ? ' past' : '')} onClick={() => go(s.id)} />
          ))}
        </div>
        <div className="where">
          {station.num === '+' ? 'BONUS' : station.num} · {station.name.toUpperCase()}
        </div>
      </header>

      <aside className="panel">
        <div className="panel-scroll">
          <div className="eyebrow">{station.num === '+' ? 'BONUS STOP' : `STOP ${station.num}`}</div>
          <h2>{station.name}</h2>
          <div className="scene-name">
            {/^The /.test(station.scene) ? station.scene.replace(/^The (\S)/, (_, c: string) => ('is ' + ('AEIO'.includes(c) ? 'an ' : 'a ') + c)) : station.scene}
          </div>
          <p className="tagline">{station.tagline}</p>

          {levels && (
            <div className="levels">
              <div className="level-row">
                {levels.map((name, i) => (
                  <button key={name} title={name} className={'lvl' + (i + 1 === level ? ' on' : i + 1 < level ? ' past' : '')} onClick={() => { setPlaying(false); goLevel(i + 1) }}>
                    {i + 1}
                  </button>
                ))}
                <button className="lvl play" onClick={() => { if (!playing && level >= levels.length) goLevel(1); setPlaying(!playing) }}>
                  {playing ? '❚❚' : '▶'}
                </button>
              </div>
              <div className="level-name">
                {station.stepWord ?? 'Level'} {level}: {levels[level - 1]}
              </div>
            </div>
          )}

          {sel ? (
            <div className="lesson" key={sel.id}>
              <button className="back" onClick={() => setSelected(null)}>
                ← overview
              </button>
              <div className="lesson-meta">{sel.metaphor} =</div>
              <h3>{sel.title}</h3>
              <p>{sel.body}</p>
              {sel.code && <pre>{sel.code}</pre>}
              {sel.problem && (
                <div className="problem">
                  <b>What breaks next</b>
                  {sel.problem}
                </div>
              )}
              {sel.link && (
                <button className="deeper" onClick={() => go(sel.link!)}>
                  Go deeper: the {stations.find((x) => x.id === sel.link)?.name} stop →
                </button>
              )}
            </div>
          ) : (
            <div className="lesson">
              <p>{station.intro}</p>
              {station.reel && (
                <blockquote>
                  “{station.reel}”<span>from the reel</span>
                </blockquote>
              )}
            </div>
          )}

          <div className="parts-head">
            Explore the scene <span>{seen.size}/{station.hotspots.length}</span>
          </div>
          <div className="parts">
            {station.hotspots.map((h) => (
              <button
                key={h.id}
                className={'part' + (selected === h.id ? ' sel' : '') + (hovered === h.id ? ' hot' : '') + (seen.has(h.id) ? ' seen' : '')}
                onMouseEnter={() => setHovered(h.id)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => select(h.id)}
              >
                <span className="part-label">{h.label}</span>
                <span className="part-meta">{h.metaphor}</span>
              </button>
            ))}
          </div>

          <div className="takeaway">
            <b>Takeaway</b>
            {station.takeaway}
          </div>
        </div>
        <nav className="pager">
          <button disabled={!prev} onClick={() => prev && go(prev.id)}>
            ← {prev ? prev.name : ''}
          </button>
          {next ? (
            <button className="next" onClick={() => go(next.id)}>
              {next.name} →
            </button>
          ) : (
            <button className="next" onClick={() => go('')}>
              Finish ✓
            </button>
          )}
        </nav>
      </aside>

      <div className="hint">Hover anything with a glowing diamond · click to learn · drag to orbit · ← → to travel</div>
    </div>
  )
}

/** Remembers which parts of each station you have opened. */
function useSeen(stationId: string, selected: string | null) {
  const key = 'seen:' + stationId
  const [seen, setSeen] = useState<Set<string>>(() => new Set(JSON.parse(localStorage.getItem(key) || '[]')))
  useEffect(() => {
    if (!selected || seen.has(selected)) return
    const n = new Set(seen).add(selected)
    setSeen(n)
    localStorage.setItem(key, JSON.stringify([...n]))
  }, [selected, seen, key])
  return seen
}
