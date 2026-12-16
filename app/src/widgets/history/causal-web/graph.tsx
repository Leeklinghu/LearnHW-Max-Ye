import { useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { arrowPath, graphLayout } from './layout'
import { connectionsOf, initialsOf, labelOf, linkKey, type Relationship, type Web } from './model'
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

const narrow = () => window.matchMedia('(max-width: 700px)')
function subscribe(update: () => void) {
  const query = narrow()
  query.addEventListener('change', update)
  return () => query.removeEventListener('change', update)
}

function activate(event: KeyboardEvent<SVGGElement>, action: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    action()
  }
}

interface GraphProps {
  web: Web
  selected: string
  connection: string | null
  onSelect: (id: string, link?: string) => void
}

export function Graph({ web, selected, connection, onSelect }: GraphProps) {
  const compact = useSyncExternalStore(subscribe, () => narrow().matches, () => false)
  const { width, height, nodes, bend } = graphLayout(web, compact)
  const [hover, setHover] = useState<string | null>(null)
  const active = hover ?? selected
  const neighbors = new Set([active])
  for (const link of web.links) {
    if (link.from === active) neighbors.add(link.to)
    if (link.to === active) neighbors.add(link.from)
  }
  const byId = new Map(web.events.map(event => [event.id, event]))

  return (
    <svg className="cw-graph" viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Events and causal links">
      <defs>
        {Object.entries(styles).map(([type, style]) => (
          <marker key={type} id={`cw-${type}`} orient="auto" markerUnits="userSpaceOnUse"
            markerWidth="13" markerHeight="12" refX="12" refY="6">
            <path d="M0 0L13 6L0 12L2 6Z" fill={style.color} />
          </marker>
        ))}
      </defs>
      {web.links.map(link => {
        const { from, to, type } = link
        const key = linkKey(link)
        const { label, dash, color } = styles[type]
        const emphasized = from === active || to === active
        const path = arrowPath(nodes[from], nodes[to], bend[key])
        const inspect = () => onSelect(selected === from ? from : to, key)
        const name = `${labelOf(byId.get(from)!)} → ${labelOf(byId.get(to)!)}: ${label}`
        return (
          <g key={key} className="cw-edge" role="button" tabIndex={0}
            aria-label={name} aria-pressed={connection === key} opacity={emphasized ? 1 : 0.5}
            onClick={inspect} onKeyDown={event => activate(event, inspect)}>
            <title>{name}</title>
            <path d={path} fill="none" stroke="transparent" strokeWidth="24" />
            <path d={path} fill="none" stroke={color} strokeDasharray={dash} strokeLinecap="round"
              strokeWidth={emphasized ? 3.8 : 2.8} markerEnd={`url(#cw-${type})`} />
          </g>
        )
      })}
      {web.events.map((event, index) => {
        const { id } = event
        const { x, y, r, badge } = nodes[id]
        const { causes, effects } = connectionsOf(web, id)
        const count = causes.length + effects.length
        const current = selected === id
        const pick = () => onSelect(id)
        const ink = current ? 'var(--hw-red)' : 'var(--hw-black)'
        const faded = !(current || neighbors.has(id))
        const clip = `cw-photo-${index}`
        return (
          <g key={id} transform={`translate(${x} ${y})`} className="cw-node" role="button" tabIndex={0}
            aria-label={`${event.title}, ${formatRange(event.date, event.end)}, ${count} ${count === 1 ? 'link' : 'links'}`}
            aria-pressed={current} onClick={pick} onKeyDown={key => activate(key, pick)}
            onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(id) }} onPointerLeave={() => setHover(null)}>
            <title>{event.title} · {formatRange(event.date, event.end)}</title>
            <circle className="cw-ring" r={r + 4} fill="white" stroke={current ? ink : 'var(--hw-border)'} strokeWidth={current ? 4 : 1.5} />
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