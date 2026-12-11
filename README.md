# Backend City: system design in 3D

Live: https://colebui.github.io/system-design/ (deployed by `.github/workflows/pages.yml` on every push to `main`).

A website that teaches backend system design by following one chat message through twelve stops. Each stop is a 3D metaphor scene: hover anything with a glowing diamond to see what it is, click it to open the lesson.

Built from the reel "Backend Engineering 101" (raw transcript in [docs/reel-transcript.md](docs/reel-transcript.md)), plus two bonus stops (Auth and MCP).

| Stop | Concept | Scene |
| --- | --- | --- |
| 01 | Server | The 24/7 Kitchen (chef = app, spice jars = languages, recipe books = frameworks) |
| 02 | API | The Drive-Thru (menu board = contract, speaker = endpoint, pickup window = response) |
| + | Auth | The Airport Checkpoint (ID podium, boarding pass = JWT, X-ray, gates = authorization) |
| 03 | Database | The Grand Library (shelves = tables, card catalog = indexes, ledger = transactions) |
| 04 | Cache | The Bartender's Speed Rail (rail = Redis, cellar = database, expiry tags = TTL) |
| 05 | WebSockets | The Pneumatic Tube (tired courier = polling, open tube = persistent connection) |
| 06 | Message Queue | The Baggage Conveyor (check-in = producer, handlers = workers, lost & found = DLQ) |
| 07 | Load Balancer | The Toll Plaza (control tower, booths = instances, closed booth = health check) |
| 08 | Containers | The Shipping Port (container = Docker, crane = Kubernetes, manifest = desired state) |
| 09 | Architecture | Castle vs Village (monolith vs microservices, roads = network calls) |
| 10 | Observability | Mission Control (gauges = metrics, printer = logs, beam = traces, siren = alerts) |
| + | 7 Levels of Scale | The Growing City: one scene that grows level by level, from one server to a separate database, load balancer, cache, queue, CDN, then replicas and shards ([second reel](docs/reel-7-levels-transcript.md)) |
| + | Design Spotify Wrapped | The Year-in-Music Factory: a case study in seven steps (requirements, play events, Kafka to a data lake, the year-end batch that fails, daily rollups, a key-value locker wall keyed by user, launch-day pre-scaling and load tests) ([third reel](docs/reel-spotify-wrapped-transcript.md)) |
| + | MCP | The Universal Power Strip (robot = host, plug = client, sockets = servers) |

## Run

```
npm install
npm run dev
```

Models: `tools/models.py` builds the detailed props (people, chef, car, server rack, robots, ship, containers, castle, bottles) in Blender 5.2 and exports GLBs to `public/models`:

```
"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --python tools/models.py -- public/models
```

Stack: Vite, React, TypeScript, three.js via react-three-fiber, drei and postprocessing. Every model is built from code (no downloaded assets).

## Where things live

- `src/data/stations.ts` all lesson text, hotspot by hotspot
- `src/scenes/*Scene.tsx` one 3D scene per stop; wrap any part in `<Hotspot id="...">` to make it teachable
- `src/three/kit.tsx` shared pieces (Hotspot, Platform, Person, PathMover, glow materials)
- `src/three/Stage.tsx` the canvas, lights, camera and bloom
