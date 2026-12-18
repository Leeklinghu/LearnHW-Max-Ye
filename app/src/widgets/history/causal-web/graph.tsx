import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { panCamera, zoomCamera, type Camera } from './camera'
import type { View } from './explore'
import { arrowPath, keepInside, type Layout, type Portrait } from './layout'
import { initialsOf, labelOf, linkKey, type Relationship, type Web } from './model'
import { formatRange } from './validate'

const styles = {
  direct: { label: 'Direct cause', color: 'var(--hw-red)', dash: undefined },
  trigger: { label: 'Trigger', color: 'var(--hw-gold)', dash: '1 7' },
  condition: { label: 'Long-term condition', color: 'var(--hw-secondary-blue)', dash: '10 7' },
}

export function LineKey({ type }: { type: Relationship }) {
  const { label, color, dash } = styles[type]
  return (
    <span className="legend-key__item">
      <svg width="36" height="14" viewBox="0 0 36 14" aria-hidden="true">
        <path d="M2 7H29" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={dash} />
        <path d="M26 2L36 7L26 12Z" fill={color} />
      </svg>
      {label}
    </span>
  )
}

function activate(event: KeyboardEvent<SVGGElement>, action: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    action()
  }
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

interface Point { x: number; y: number }
interface Lean { id: string; x: number; y: number }
type Gesture =
  | { kind: 'link'; id: string; client: Point; moved: boolean }
  | { kind: 'node'; id: string; start: Point; origin: Point; client: Point; moved: boolean; at?: [number, number]; lean?: Lean }
  | { kind: 'pan'; client: Point; camera: Camera; moved: boolean }
  | { kind: 'pinch'; distance: number; mid: Point }

interface GraphProps {
  web: Web
  layout: Layout
  compact: boolean
  reduced: boolean // prefers reduced motion
  camera: Camera
  view: View
  selected: string
  connection: string | null
  destination?: string
  picking: boolean // choosing a Path destination or the effect for Connect
  pickLabel?: string // spoken before an event's name while picking
  placing: boolean // tap-to-move: the next empty spot receives the selected event
  onSelect: (id: string, link?: string) => void
  onConnect?: (from: string, to: string) => void
  onCamera: (camera: Camera) => void
  onMove: (id: string, at: [number, number]) => void
  onResize?: (width: number) => void
}

/* The camera is the viewBox, so panning and zooming never touch positions.
   Dragging an event reports one new position when the drag ends; its
   neighbors lean toward it while dragging and settle back afterward. */
export function Graph(props: GraphProps) {
  const { web, layout, compact, reduced, camera, view, selected, connection, destination, picking, pickLabel = 'Path to ', placing, onSelect } = props
  const svg = useRef<SVGSVGElement>(null)
  const latest = useRef(props)
  // The newest camera, including ones emitted but not yet rendered, so fast
  // wheel and drag events build on each other instead of on a stale frame.
  const shown = useRef(camera)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)
  const swallowClick = useRef(false)
  const settle = useRef(0)
  const [hover, setHover] = useState<string | null>(null)
  const [connecting, setConnecting] = useState<{ from: Point; to: Point } | null>(null)
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null)
  const [lean, setLean] = useState<Lean | null>(null)

  useEffect(() => { latest.current = props })
  useEffect(() => { shown.current = camera }, [camera])

  function emit(next: Camera) {
    shown.current = next
    latest.current.onCamera(next)
  }

  // Screen point to layout units. The viewBox keeps the board's aspect ratio,
  // so one scale applies to both axes.
  function toLayout(x: number, y: number): Point | null {
    const box = svg.current?.getBoundingClientRect()
    if (!box?.width) return null
    const now = shown.current
    const scale = now.w / box.width
    return { x: now.x + (x - box.left) * scale, y: now.y + (y - box.top) * scale }
  }

  // Layout units per screen pixel at the current zoom.
  const unit = () => shown.current.w / (svg.current?.getBoundingClientRect().width || shown.current.w)

  // Wheel and trackpad pinch zoom around the pointer. React's onWheel is passive.
  useEffect(() => {
    const board = svg.current
    if (!board) return
    const wheel = (event: WheelEvent) => {
      if (!event.deltaY) return
      event.preventDefault()
      const at = toLayout(event.clientX, event.clientY)
      const step = clamp(event.deltaY * (event.deltaMode ? 14 : 1), -150, 150)
      emit(zoomCamera(shown.current, latest.current.layout, Math.exp(-step * 0.0025), at ?? undefined))
    }
    board.addEventListener('wheel', wheel, { passive: false })
    return () => board.removeEventListener('wheel', wheel)
  }, [])

  useEffect(() => {
    const board = svg.current
    if (!board || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => latest.current.onResize?.(entry.contentRect.width))
    observer.observe(board)
    return () => observer.disconnect()
  }, [])

  useEffect(() => () => cancelAnimationFrame(settle.current), [])

  // Neighbors spring back after a drag; with reduced motion they simply return.
  function release(from: Lean | undefined) {
    cancelAnimationFrame(settle.current)
    if (!from || reduced) return setLean(null)
    const began = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / 260)
      const k = (1 - t) * (1 - t)
      setLean(t < 1 ? { id: from.id, x: from.x * k, y: from.y * k } : null)
      if (t < 1) settle.current = requestAnimationFrame(tick)
    }
    settle.current = requestAnimationFrame(tick)
  }

  function pointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    swallowClick.current = false
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      setConnecting(null)
      setDrag(null)
      setLean(null)
      gesture.current = { kind: 'pinch', distance: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
      return
    }
    if (pointers.current.size > 2) return
    const target = event.target as Element
    const id = target.closest('[data-id]')?.getAttribute('data-id')
    const client = { x: event.clientX, y: event.clientY }
    if (id && !picking && !placing && event.shiftKey && props.onConnect) {
      gesture.current = { kind: 'link', id, client, moved: false }
    } else if (id && !picking) {
      const start = toLayout(event.clientX, event.clientY)
      const node = layout.nodes[id]
      if (start) gesture.current = { kind: 'node', id, start, origin: { x: node.x, y: node.y }, client, moved: false }
    } else if (!id && !target.closest('.cw-edge')) {
      gesture.current = { kind: 'pan', client, camera: shown.current, moved: false }
    } else {
      gesture.current = null
    }
  }

  function pointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const now = gesture.current
    if (!now) return
    if (now.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()]
      if (!b) return
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const scale = unit()
      let next = panCamera(shown.current, (mid.x - now.mid.x) * scale, (mid.y - now.mid.y) * scale)
      shown.current = next
      const at = toLayout(mid.x, mid.y)
      if (at && now.distance > 0) next = zoomCamera(next, layout, distance / now.distance, at)
      gesture.current = { kind: 'pinch', distance, mid }
      emit(next)
      return
    }
    const dx = event.clientX - now.client.x
    const dy = event.clientY - now.client.y
    if (!now.moved && Math.hypot(dx, dy) < 5) return
    if (!now.moved) {
      now.moved = true
      try { svg.current?.setPointerCapture(event.pointerId) } catch { /* pointer already gone */ }
      setHover(null)
    }
    if (now.kind === 'pan') {
      // Measured from where the drag began, so no movement is lost between frames.
      const scale = now.camera.w / (svg.current?.getBoundingClientRect().width || now.camera.w)
      emit(panCamera(now.camera, dx * scale, dy * scale))
      return
    }
    const at = toLayout(event.clientX, event.clientY)
    if (!at) return
    if (now.kind === 'link') {
      setConnecting({ from: layout.nodes[now.id], to: at })
      return
    }
    const [x, y] = keepInside(layout, now.id, now.origin.x + at.x - now.start.x, now.origin.y + at.y - now.start.y)
    const shift = { x: (x - now.origin.x) * 0.15, y: (y - now.origin.y) * 0.15 }
    const size = Math.hypot(shift.x, shift.y)
    const cap = size > 30 ? 30 / size : 1
    now.at = [x, y]
    now.lean = { id: now.id, x: shift.x * cap, y: shift.y * cap }
    cancelAnimationFrame(settle.current)
    setDrag({ id: now.id, x, y })
    setLean(now.lean)
  }

  function pointerUp(event: PointerEvent<SVGSVGElement>) {
    if (!pointers.current.delete(event.pointerId)) return
    const now = gesture.current
    gesture.current = null
    if (now?.kind === 'pinch') {
      swallowClick.current = true
      return
    }
    if (!now?.moved) return
    swallowClick.current = true
    if (now.kind === 'link') {
      setConnecting(null)
      if (event.type !== 'pointerup') return
      // Pointer capture sends the release to the SVG, not the event under the cursor.
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.cw-node')
      if (!target || !svg.current?.contains(target)) return
      const to = target.getAttribute('data-id')
      if (to && to !== now.id) props.onConnect?.(now.id, to)
      return
    }
    if (now.kind !== 'node') return
    if (now.at && event.type === 'pointerup') latest.current.onMove(now.id, now.at)
    setDrag(null)
    release(now.lean)
  }

  function boardClick(event: MouseEvent<SVGSVGElement>) {
    if (!placing || (event.target as Element).closest('[data-id], .cw-edge')) return
    const at = toLayout(event.clientX, event.clientY)
    if (at) props.onMove(selected, keepInside(layout, selected, at.x, at.y))
  }

  function nudge(event: KeyboardEvent<SVGGElement>, id: string) {
    const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key]
    if (!event.shiftKey || !step) return false
    event.preventDefault()
    const node = layout.nodes[id]
    props.onMove(id, keepInside(layout, id, node.x + step[0], node.y + step[1]))
    return true
  }

  // Where each event is drawn right now, including a drag in progress.
  const leaning = new Set<string>()
  if (lean) {
    for (const link of view.links) {
      if (link.from === lean.id) leaning.add(link.to)
      if (link.to === lean.id) leaning.add(link.from)
    }
  }
  const nodes: Record<string, Portrait> = {}
  for (const [id, node] of Object.entries(layout.nodes)) {
    if (drag?.id === id) nodes[id] = { ...node, x: drag.x, y: drag.y }
    else if (lean && id !== lean.id && leaning.has(id)) nodes[id] = { ...node, x: node.x + lean.x, y: node.y + lean.y }
    else nodes[id] = node
  }

  const active = view.lit || drag ? selected : hover ?? selected
  const near = new Set([active])
  for (const link of view.links) {
    if (link.from === active) near.add(link.to)
    if (link.to === active) near.add(link.from)
  }
  const lit = view.lit ?? near
  const strong = Boolean(view.lit)
  const byId = new Map(web.events.map(event => [event.id, event]))
  const classes = ['cw-graph', picking && 'is-picking', placing && 'is-placing', drag && 'is-dragging'].filter(Boolean).join(' ')

  return (
    <svg ref={svg} className={classes} viewBox={`${camera.x} ${camera.y} ${camera.w} ${camera.h}`}
      role="group" aria-label="Events and causal links. Drag empty space to pan; use the zoom buttons or the wheel to zoom."
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}
      onClickCapture={event => {
        if (!swallowClick.current) return
        swallowClick.current = false
        event.stopPropagation()
      }}
      onClick={boardClick}>
      <defs>
        {Object.entries(styles).map(([type, style]) => (
          <marker key={type} id={`cw-${type}`} orient="auto" markerUnits="userSpaceOnUse"
            markerWidth="13" markerHeight="12" refX="12" refY="6">
            <path d="M0 0L13 6L0 12L2 6Z" fill={style.color} />
          </marker>
        ))}
      </defs>
      {view.links.map(link => {
        const { from, to, type } = link
        const key = linkKey(link)
        if (!view.visibleLinks.has(key)) return null
        const { label, dash, color } = styles[type]
        const emphasized = view.litLinks ? view.litLinks.has(key) : view.lit ? lit.has(from) && lit.has(to) : from === active || to === active
        const path = arrowPath(nodes[from], nodes[to], layout.bend[key])
        const inspect = () => { if (!picking) onSelect(selected === from ? from : to, key) }
        const name = `${labelOf(byId.get(from)!)} → ${labelOf(byId.get(to)!)}: ${label}`
        return (
          <g key={key} className="cw-edge" role="button" tabIndex={0}
            aria-label={name} aria-pressed={connection === key} opacity={emphasized ? 1 : strong ? 0.14 : 0.5}
            onClick={inspect} onKeyDown={event => activate(event, inspect)}>
            <title>{name}</title>
            <path d={path} fill="none" stroke="transparent" strokeWidth="24" />
            <path d={path} fill="none" stroke={color} strokeDasharray={dash} strokeLinecap="round"
              strokeWidth={emphasized ? 3.8 : 2.8} markerEnd={`url(#cw-${type})`} />
          </g>
        )
      })}
      {connecting && (
        <line x1={connecting.from.x} y1={connecting.from.y} x2={connecting.to.x} y2={connecting.to.y}
          stroke="var(--hw-black)" strokeWidth="3" strokeDasharray="6 4" pointerEvents="none" aria-hidden="true" />
      )}
      {web.events.map((event, index) => {
        const { id } = event
        if (!view.visible.has(id)) return null
        const { x, y, r, badge, count } = nodes[id]
        const current = selected === id
        const goal = destination === id
        const pick = () => onSelect(id)
        const ink = current ? 'var(--hw-red)' : 'var(--hw-black)'
        const faded = !(current || lit.has(id))
        const clip = `cw-photo-${index}`
        const ring = current ? ink : goal ? 'var(--hw-gold)' : 'var(--hw-border)'
        return (
          <g key={id} data-id={id} transform={`translate(${x} ${y})`} className="cw-node" role="button" tabIndex={0}
            aria-label={`${picking ? pickLabel : ''}${event.title}, ${formatRange(event.date, event.end)}, ${count} ${count === 1 ? 'link' : 'links'}`}
            aria-pressed={current} opacity={faded && strong ? 0.32 : 1}
            onClick={pick} onKeyDown={key => { if (!nudge(key, id)) activate(key, pick) }}
            onPointerEnter={e => { if (e.pointerType === 'mouse' && !gesture.current) setHover(id) }} onPointerLeave={() => setHover(null)}>
            <title>{`${event.title} · ${formatRange(event.date, event.end)}`}</title>
            <circle className="cw-ring" r={r + 4} fill="white" stroke={ring} strokeWidth={current || goal ? 4 : 1.5} />
            {event.image ? (
              <>
                <clipPath id={clip}><circle r={r} /></clipPath>
                <image href={event.image} x={-r} y={-r} width={2 * r} height={2 * r} preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#${clip})`} opacity={faded ? 0.68 : 1} />
              </>
            ) : (
              <g opacity={faded ? 0.68 : 1}>
                <circle r={r} fill="var(--hw-secondary-black)" />
                <text className="cw-initials" dy=".35em" fill="white" fontSize={r * 0.72}>{initialsOf(event.title)}</text>
              </g>
            )}
            <circle cx={badge.x} cy={badge.y} r={compact ? 10 : 12} fill={ink} stroke="white" strokeWidth="2" />
            <text x={badge.x} y={badge.y} dy=".34em" fill="white" fontSize={compact ? 12 : 14}>{count}</text>
            <text y={r + (compact ? 20 : 24)} fontSize={compact ? 13 : 17} fill={ink}
              stroke="white" strokeWidth="6" paintOrder="stroke" strokeLinejoin="round">{labelOf(event, compact ? 16 : 22)}</text>
          </g>
        )
      })}
    </svg>
  )
}