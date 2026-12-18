import { connectionsOf, type Placement, type Web } from './model'

/* Positions are SVG units. They never encode dates or causal strength:
   automatic layout only puts a cause before its effect so arrows read forward. */

interface Point { x: number; y: number }
export interface Portrait extends Point { id: string; r: number; count: number; badge: Point }
export interface Layout { nodes: Record<string, Portrait>; width: number; height: number; bend: Record<string, number> }

function radius(count: number, compact: boolean) {
  return compact ? Math.min(22 + count * 2, 34) : Math.min(28 + count * 4, 52)
}

// Longest chain of causes before each event; links that close a cycle are ignored.
function depths(web: Web) {
  const causes = new Map(web.events.map(event => [event.id, [] as string[]]))
  for (const link of web.links) causes.get(link.to)?.push(link.from)
  const depth = new Map<string, number>()
  const visiting = new Set<string>()
  const visit = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!
    if (visiting.has(id)) return -1
    visiting.add(id)
    let best = 0
    for (const cause of causes.get(id) ?? []) best = Math.max(best, visit(cause) + 1)
    visiting.delete(id)
    depth.set(id, best)
    return best
  }
  web.events.forEach(event => visit(event.id))
  return { depth, causes }
}

// Groups in reading order: one per depth, then every unlinked event together.
function groups(web: Web) {
  const linked = new Set(web.links.flatMap(link => [link.from, link.to]))
  const { depth, causes } = depths(web)
  const layers: string[][] = []
  for (const { id } of web.events.filter(event => linked.has(event.id))) (layers[depth.get(id)!] ??= []).push(id)
  const order = new Map<string, number>()
  const result = layers.filter(Boolean).map(layer => {
    // Sit each event near its causes to reduce crossings.
    const pull = (id: string) => {
      const placed = causes.get(id)!.filter(cause => order.has(cause)).map(cause => order.get(cause)!)
      return placed.length ? placed.reduce((a, b) => a + b) / placed.length : Infinity
    }
    const sorted = [...layer].sort((a, b) => pull(a) - pull(b))
    sorted.forEach((id, i) => order.set(id, i))
    return sorted
  })
  const loose = web.events.filter(event => !linked.has(event.id)).map(event => event.id)
  if (loose.length) result.push(loose)
  return result
}

const chunk = <T,>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size))

function automatic(web: Web, compact: boolean, sizes: Record<string, number>) {
  const R = Math.max(...Object.values(sizes))
  const at: Record<string, [number, number]> = {}

  if (compact) {
    // Phones: causes above effects, up to three events per row.
    const width = 396
    const rowGap = 2 * R + 74
    const rows = groups(web).flatMap(group => chunk(group, 3))
    const top = R + 24
    rows.forEach((row, i) => row.forEach((id, j) => {
      at[id] = [width / 2 + (j - (row.length - 1) / 2) * 132, top + i * rowGap]
    }))
    const height = Math.max(top + (rows.length - 1) * rowGap + R + 48, 420)
    const shift = (height - (top + (rows.length - 1) * rowGap + R + 48)) / 2
    for (const id in at) at[id][1] += shift
    return { width, height, at }
  }

  // Wide screens: causes left of effects, four per column, five columns per band.
  const colGap = Math.max(2 * R + 100, 210)
  const rowGap = 2 * R + 64
  const stagger = rowGap * 0.3
  const columns = groups(web).flatMap(group => chunk(group, 4))
  const bands = chunk(columns, 5)
  const bandHeight = (band: string[][]) => Math.max(...band.map(col => col.length)) * rowGap + stagger
  const width = Math.max(Math.max(...bands.map(band => band.length)) * colGap, 960)
  let top = 24
  for (const band of bands) {
    const rows = Math.max(...band.map(col => col.length))
    const left = (width - band.length * colGap) / 2
    band.forEach((col, i) => col.forEach((id, j) => {
      const y = top + R + (j + (rows - col.length) / 2) * rowGap + (i % 2) * stagger
      at[id] = [left + (i + 0.5) * colGap, y]
    }))
    top += bandHeight(band)
  }
  const used = top + 24
  const height = Math.max(used, 420)
  for (const id in at) at[id][1] += (height - used) / 2
  return { width, height, at }
}

// A hand-made layout with room added below for events it doesn't know about,
// such as ones a student added to a copy of the example.
function extend(preset: Placement, web: Web, compact: boolean, sizes: Record<string, number>): Placement {
  const missing = web.events.filter(event => !preset.at[event.id]).map(event => event.id)
  if (!missing.length) return preset
  const R = Math.max(...missing.map(id => sizes[id]))
  const gap = compact ? 132 : 180
  const rowGap = 2 * R + (compact ? 74 : 64)
  const rows = chunk(missing, Math.max(1, Math.floor((preset.width - 40) / gap)))
  const at = { ...preset.at }
  rows.forEach((row, i) => row.forEach((id, j) => {
    at[id] = [preset.width / 2 + (j - (row.length - 1) / 2) * gap, preset.height + R + 8 + i * rowGap]
  }))
  return { ...preset, at, height: preset.height + rows.length * rowGap + 16 }
}

export function graphLayout(web: Web, compact: boolean): Layout {
  const sizes: Record<string, number> = {}
  const counts: Record<string, number> = {}
  for (const { id } of web.events) {
    const { causes, effects } = connectionsOf(web, id)
    counts[id] = causes.length + effects.length
    sizes[id] = radius(counts[id], compact)
  }
  const hand = web.preset?.[compact ? 'portrait' : 'landscape']
  const preset: Placement | undefined = hand && extend(hand, web, compact, sizes)
  const { width, height, at } = preset ?? automatic(web, compact, sizes)
  const nodes: Record<string, Portrait> = {}
  for (const { id } of web.events) {
    const r = sizes[id]
    const [x, y] = at[id]
    // Leave the approach to each portrait free for incoming arrows.
    const left = preset?.badgeLeft?.includes(id)
    const below = preset?.badgeBelow?.includes(id)
    nodes[id] = { id, x, y, r, count: counts[id], badge: { x: r * (left ? -0.78 : 0.78), y: r * (below ? 0.72 : -0.72) } }
  }
  return { nodes, width, height, bend: preset?.bend ?? {} }
}

/* ---------- Moved events ----------
   Positions a student chose by dragging or Reflow, in layout units, kept per
   orientation. They change only where an event sits, never its date or links. */

export type Positions = Record<string, [number, number]>
export type Orientation = 'landscape' | 'portrait'
export type SavedPositions = Partial<Record<Orientation, Positions>>

export const orientationOf = (compact: boolean): Orientation => (compact ? 'portrait' : 'landscape')

export function placeNodes(layout: Layout, positions: Positions = {}): Layout {
  const nodes: Record<string, Portrait> = {}
  for (const [id, node] of Object.entries(layout.nodes)) {
    const at = positions[id]
    nodes[id] = at ? { ...node, x: at[0], y: at[1] } : node
  }
  return { ...layout, nodes }
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

// Keep a moved event, its caption and badge on the board.
export function keepInside(layout: Layout, id: string, x: number, y: number): [number, number] {
  const r = layout.nodes[id].r
  return [
    Math.round(clamp(x, r + 16, layout.width - r - 16) * 10) / 10,
    Math.round(clamp(y, r + 16, layout.height - r - 36) * 10) / 10,
  ]
}

// Reflow: linked events attract, crowded ones push apart, and everything stays
// near where it started and inside the canvas. Deterministic for the same input.
export function reflow(layout: Layout, links: { from: string; to: string }[], rounds = 160): Positions {
  const { width, height } = layout
  const ids = Object.keys(layout.nodes)
  const r = (id: string) => layout.nodes[id].r
  const start = Object.fromEntries(ids.map(id => [id, { x: layout.nodes[id].x, y: layout.nodes[id].y }]))
  const at = Object.fromEntries(ids.map(id => [id, { ...start[id] }]))
  const keepInside = (id: string) => {
    const margin = r(id) + 16
    at[id].x = clamp(at[id].x, margin, width - margin)
    at[id].y = clamp(at[id].y, margin, height - margin - 20) // room for the caption
  }
  const want = clamp(Math.sqrt((width * height) / Math.max(ids.length, 1)) * 0.8, 120, 260)
  const apart = (i: number, j: number) => {
    const a = at[ids[i]]
    const b = at[ids[j]]
    let dx = b.x - a.x
    let dy = b.y - a.y
    let d = Math.hypot(dx, dy)
    if (d < 0.5) { dx = Math.cos(i + 2 * j); dy = Math.sin(i + 2 * j); d = 1 }
    return { dx: dx / d, dy: dy / d, d }
  }

  if (ids.length > 1) {
    const index = new Map(ids.map((id, i) => [id, i]))
    for (let t = 0; t < rounds; t++) {
      const move = ids.map(() => ({ x: 0, y: 0 }))
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const { dx, dy, d } = apart(i, j)
          const need = r(ids[i]) + r(ids[j]) + 48
          const push = Math.min(14, (want * want * 0.6) / Math.max(d * d, 100)) + (d < need ? 0.5 * (need - d) : 0)
          move[i].x -= dx * push; move[i].y -= dy * push
          move[j].x += dx * push; move[j].y += dy * push
        }
      }
      for (const link of links) {
        const i = index.get(link.from)
        const j = index.get(link.to)
        if (i === undefined || j === undefined || i === j) continue
        const { dx, dy, d } = apart(i, j)
        const pull = clamp(0.05 * (d - want), -6, 10)
        move[i].x += dx * pull; move[i].y += dy * pull
        move[j].x -= dx * pull; move[j].y -= dy * pull
      }
      const cool = 0.7 * (1 - t / rounds)
      ids.forEach((id, i) => {
        at[id].x += cool * (move[i].x + 0.02 * (start[id].x - at[id].x))
        at[id].y += cool * (move[i].y + 0.02 * (start[id].y - at[id].y))
        keepInside(id)
      })
    }
    // Finish by separating anything still overlapping.
    for (let pass = 0; pass < 80; pass++) {
      let moved = false
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const { dx, dy, d } = apart(i, j)
          const overlap = r(ids[i]) + r(ids[j]) + 26 - d
          if (overlap <= 0) continue
          moved = true
          at[ids[i]].x -= (dx * overlap) / 2; at[ids[i]].y -= (dy * overlap) / 2
          at[ids[j]].x += (dx * overlap) / 2; at[ids[j]].y += (dy * overlap) / 2
          keepInside(ids[i]); keepInside(ids[j])
        }
      }
      if (!moved) break
    }
  }
  return Object.fromEntries(ids.map(id => [id, [Math.round(at[id].x * 10) / 10, Math.round(at[id].y * 10) / 10]]))
}

// Clip along the end tangents so even a curved arrow ends outside the ring.
function boundary(node: Portrait, control: Point, gap: number) {
  const dx = control.x - node.x
  const dy = control.y - node.y
  const scale = (node.r + gap) / Math.hypot(dx, dy)
  return `${node.x + dx * scale} ${node.y + dy * scale}`
}

export function arrowPath(start: Portrait, end: Portrait, bend?: number) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  // Steep rising links approach from the side, not through the caption.
  const amount = -dy > Math.abs(dx) ? 0.44 : bend ?? 0.16
  const control = {
    x: (start.x + end.x) / 2 + dy * amount,
    y: (start.y + end.y) / 2 - dx * amount,
  }
  return `M ${boundary(start, control, 6)} Q ${control.x} ${control.y} ${boundary(end, control, 10)}`
}
