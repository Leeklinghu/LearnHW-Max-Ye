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

export function graphLayout(web: Web, compact: boolean): Layout {
  const sizes: Record<string, number> = {}
  const counts: Record<string, number> = {}
  for (const { id } of web.events) {
    const { causes, effects } = connectionsOf(web, id)
    counts[id] = causes.length + effects.length
    sizes[id] = radius(counts[id], compact)
  }
  const preset: Placement | undefined = web.preset?.[compact ? 'portrait' : 'landscape']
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
