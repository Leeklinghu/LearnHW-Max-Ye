import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react'
import { IconSearch } from '../../../components/icons'
import { ZOOM, fitCamera, homeCamera, revealCamera, zoomCamera, zoomOf, type Camera } from './camera'
import { maxSteps, neighborhood, searchEvents, shortestPath, traceLayers, viewOf, type Exploration } from './explore'
import { LinkDialog, EventDialog } from './forms'
import { Graph, LineKey } from './graph'
import { graphLayout, orientationOf, placeNodes, reflow, type SavedPositions } from './layout'
import { connectionsOf, initialsOf, labelOf, linkKey, relationships, type Connection, type Relationship, type Web } from './model'
import { TimelineDialog, TimelinePlayer } from './player'
import { chronology, lastStep, moveTie, revealed, stepFor, stepOf, throughAt } from './timeline'
import { LIMITS, formatRange, makeEvent, shortDate, type EventInput } from './validate'

type Side = 'All' | 'Causes' | 'Effects'

const typeNames: Record<Relationship, string> = { direct: 'direct cause', trigger: 'trigger', condition: 'long-term condition' }
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
// Time between steps while the timeline plays.
const PLAY_STEP_MS = 1500

function useMedia(query: string) {
  return useSyncExternalStore(
    update => {
      const list = window.matchMedia(query)
      list.addEventListener('change', update)
      return () => list.removeEventListener('change', update)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

interface WorkspaceProps {
  web: Web
  kind: 'example' | 'draft'
  selected: string
  onSelect: (id: string) => void
  // Present only for an editable draft.
  onChange?: (web: Web, selected: string) => void
  saveError?: string | null
  // Events the student moved, per orientation. Never changes dates or links.
  positions?: SavedPositions
  onPositions?: (positions: SavedPositions) => void
}

export function Workspace({ web, kind, selected, onSelect, onChange, saveError, positions, onPositions }: WorkspaceProps) {
  const [connection, setConnection] = useState<string | null>(null)
  const [side, setSide] = useState<Side>('All')
  const [expanded, setExpanded] = useState(false)
  const [dialog, setDialog] = useState<'event' | 'link' | 'order' | null>(null)
  const [mode, setMode] = useState<Exploration>({ kind: 'none' })
  const [filter, setFilter] = useState<Relationship | null>(null)
  const [query, setQuery] = useState('')
  const [placing, setPlacing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [cam, setCam] = useState<{ key: string; camera: Camera } | null>(null)
  const [boardWidth, setBoardWidth] = useState<number | null>(null)
  // Timeline: the newest event on the board (null = All dates), and whether it is playing.
  const [through, setThrough] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const details = useRef<HTMLDivElement>(null)
  const activeRow = useRef<HTMLDivElement>(null)
  const compact = useMedia('(max-width: 700px)')
  const reduced = useMedia('(prefers-reduced-motion: reduce)')

  const byId = new Map(web.events.map(event => [event.id, event]))
  const event = byId.get(selected) ?? web.events[0]
  const name = (id: string) => labelOf(byId.get(id)!)

  // The timeline decides which events are on the board; it never adds a link.
  const time = chronology(web.events)
  const last = lastStep(time)
  const step = stepOf(time, through)
  const shown = revealed(time, through)
  const onBoard = (link: Connection) => !shown || (shown.has(link.from) && shown.has(link.to))

  const { causes: allCauses, effects: allEffects } = connectionsOf(web, event.id)
  const causes = allCauses.filter(onBoard)
  const effects = allEffects.filter(onBoard)
  const later = allCauses.length + allEffects.length - causes.length - effects.length
  const groups = { All: [...causes, ...effects], Causes: causes, Effects: effects }
  const full = web.events.length >= LIMITS.events
  const canConnect = web.events.length >= 2

  // Layout, then any events the student moved, then the camera over it.
  const orientation = orientationOf(compact)
  const layout = placeNodes(graphLayout(web, compact), positions?.[orientation])
  const area = { width: layout.width, height: layout.height }
  const areaKey = `${orientation}:${area.width}x${area.height}`
  const camera = cam?.key === areaKey ? cam.camera : homeCamera(area)
  const setCamera = (next: Camera) => setCam({ key: areaKey, camera: next })
  const zoom = zoomOf(camera, area)
  const percent = Math.round(zoom * (boardWidth ? boardWidth / area.width : 1) * 100)

  const explored = viewOf(web, event.id, filter, mode, shown)
  const matches = query.trim() ? searchEvents(web.events, query) : null
  const view = matches && (mode.kind === 'none' || mode.kind === 'focus')
    ? { ...explored, lit: new Set(matches.map(match => match.id)), litLinks: new Set<string>() }
    : explored
  const layers = mode.kind === 'trace' ? traceLayers(explored.links, event.id, mode.direction) : []
  const deepest = maxSteps(explored.links, event.id)

  // Trace reveals one layer at a time; reduced motion shows every layer at once.
  useEffect(() => {
    if (mode.kind !== 'trace' || mode.shown >= layers.length) return
    const timer = setTimeout(() => setMode({ ...mode, shown: mode.shown + 1 }), 1100)
    return () => clearTimeout(timer)
  }, [mode, layers.length])

  // Playing advances one event at a time and stops at All dates. The ref holds
  // this render's seek so the timer always uses the current web and camera.
  const advance = useRef(() => {})
  useEffect(() => {
    advance.current = () => {
      seek(step + 1, true)
      if (step + 1 >= last) setPlaying(false)
    }
  })
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => advance.current(), PLAY_STEP_MS)
    return () => clearTimeout(timer)
  }, [playing, step])

  // Reveal the explanation inside the phone sheet without moving the graph.
  useLayoutEffect(() => {
    const sheet = details.current
    if (!sheet || !expanded) return
    const row = activeRow.current
    sheet.scrollTop = row ? row.offsetTop : 0
  }, [connection, expanded, selected])

  function fitTo(ids: Iterable<string>, max = 1) {
    // Captions run up to about 16 (phone) or 22 (wide) characters.
    setCamera(fitCamera([...ids].map(id => layout.nodes[id]).filter(Boolean), area, max, compact ? 66 : 100))
  }

  function select(id: string, link?: string) {
    setMessage(null)
    if (mode.kind === 'picking') {
      if (!link) choosePath(id)
      return
    }
    setPlaying(false)
    if (shown && !shown.has(id)) {
      // Choosing an event the timeline hasn't reached moves the timeline to it.
      setThrough(throughAt(time, stepFor(time, id)))
      setMode({ kind: 'none' })
      if (layout.nodes[id]) setCamera(revealCamera(camera, layout.nodes[id]))
    } else if (id !== event.id) {
      if (mode.kind === 'trace' || mode.kind === 'path') setMode({ kind: 'none' })
      if (mode.kind === 'focus') fitTo(neighborhood(explored.links, id, mode.steps), ZOOM.focus)
      else if (layout.nodes[id]) setCamera(revealCamera(camera, layout.nodes[id]))
    }
    onSelect(id)
    setConnection(link ?? null)
    setSide('All')
    setExpanded(true)
    setPlacing(false)
  }

  // Show the web as it stood at one step. The event that step adds becomes the selection.
  function seek(next: number, keepPlaying = false) {
    if (!keepPlaying) setPlaying(false)
    const target = Math.max(0, Math.min(next, last))
    setThrough(throughAt(time, target))
    setMode({ kind: 'none' })
    setConnection(null)
    setMessage(null)
    setPlacing(false)
    const id = time.dated[target]?.id
    if (!id) return
    if (id !== event.id && layout.nodes[id]) setCamera(revealCamera(camera, layout.nodes[id]))
    onSelect(id)
  }

  function togglePlay() {
    if (playing) return setPlaying(false)
    const first = step >= last ? 0 : step + 1
    seek(first, true)
    setPlaying(first < last)
  }

  function choosePath(to: string) {
    if (to === event.id) return setMessage('Pick a different event as the destination.')
    setMode({ kind: 'path', to, links: shortestPath(explored.links, event.id, to) })
    setConnection(null)
    setExpanded(true)
  }

  function startPath() {
    setMessage(null)
    setPlaying(false)
    setPlacing(false)
    setMode(mode.kind === 'picking' ? { kind: 'none' } : { kind: 'picking' })
  }

  function toggleFocus() {
    setMessage(null)
    setPlaying(false)
    if (mode.kind === 'focus') {
      setMode({ kind: 'none' })
      setCamera(homeCamera(area))
    } else {
      setMode({ kind: 'focus', steps: 1 })
      fitTo(neighborhood(explored.links, event.id, 1), ZOOM.focus)
    }
  }

  function widenFocus() {
    if (mode.kind !== 'focus') return
    setMode({ kind: 'focus', steps: mode.steps + 1 })
    fitTo(neighborhood(explored.links, event.id, mode.steps + 1), ZOOM.focus)
  }

  function trace(direction: 'out' | 'in') {
    setPlacing(false)
    setPlaying(false)
    if (mode.kind === 'trace' && mode.direction === direction) return setMode({ kind: 'none' })
    const found = traceLayers(explored.links, event.id, direction)
    if (!found.length) {
      setMode({ kind: 'none' })
      return setMessage(`No ${direction === 'out' ? 'effects' : 'causes'} of ${labelOf(event)} are linked${filter ? ` by a ${typeNames[filter]}` : ''}.`)
    }
    setMessage(null)
    if (mode.kind === 'focus') setCamera(homeCamera(area))
    setMode({ kind: 'trace', direction, shown: reduced ? found.length : 1 })
    setExpanded(true)
  }

  function chooseFilter(type: Relationship) {
    setFilter(filter === type ? null : type)
    if (mode.kind === 'trace' || mode.kind === 'path' || mode.kind === 'picking') setMode({ kind: 'none' })
  }

  function stop() {
    setMode({ kind: 'none' })
    setPlacing(false)
    setMessage(null)
  }

  function savePositions(next: SavedPositions) {
    onPositions?.(next)
  }

  function move(id: string, at: [number, number]) {
    savePositions({ ...positions, [orientation]: { ...positions?.[orientation], [id]: at } })
    setPlacing(false)
  }

  function reflowNow() {
    savePositions({ ...positions, [orientation]: reflow(layout, web.links) })
    setCamera(homeCamera(area))
  }

  function resetLayout() {
    const next = { ...positions }
    delete next[orientation]
    savePositions(next)
    setCamera(homeCamera(area))
  }

  function fit() {
    fitTo(view.visible, mode.kind === 'focus' ? ZOOM.focus : 1)
  }

  function chooseResult(id: string) {
    setQuery('')
    select(id)
  }

  function searchKeys(key: KeyboardEvent<HTMLInputElement>) {
    if (key.key === 'Escape') setQuery('')
    if (key.key === 'Enter' && matches?.length) chooseResult(matches[0].id)
  }

  function addEvent(input: EventInput) {
    const added = makeEvent(input, web.events)
    // Show every date so the new event is on the board.
    setThrough(null)
    setPlaying(false)
    onChange!({ ...web, events: [...web.events, added] }, added.id)
    setDialog(null)
    setConnection(null)
  }

  function addLink(link: Connection) {
    setThrough(null)
    setPlaying(false)
    onChange!({ ...web, links: [...web.links, link] }, link.to)
    setDialog(null)
    setConnection(linkKey(link))
    setSide('All')
    setExpanded(true)
  }

  function moveInOrder(id: string, direction: -1 | 1) {
    const next = moveTie(web, id, direction)
    if (next) onChange!(next, event.id)
  }

  const hiddenEvents = web.events.length - view.visible.size
  const hiddenLinks = web.links.length - view.visibleLinks.size
  const destination = mode.kind === 'path' ? mode.to : undefined

  // One line describing what the board is showing right now.
  let notice: { text: string; actions: ReactNode } | null = null
  if (placing) {
    notice = { text: `Tap an empty spot on the board to move ${labelOf(event)} there.`, actions: <button className="btn btn--outline btn--sm" onClick={() => setPlacing(false)}>Cancel</button> }
  } else if (mode.kind === 'picking') {
    notice = { text: `Path from ${labelOf(event)}: pick a destination event.`, actions: <button className="btn btn--outline btn--sm" onClick={stop}>Cancel</button> }
  } else if (mode.kind === 'path') {
    notice = {
      text: mode.links ? `${plural(mode.links.length, 'link')} from ${labelOf(event)} to ${name(mode.to)}.` : 'No forward path in this web.',
      actions: <button className="btn btn--outline btn--sm" onClick={stop}>Clear path</button>,
    }
  } else if (mode.kind === 'focus') {
    notice = {
      text: `Focus on ${labelOf(event)} · ${plural(mode.steps, 'step')} · ${plural(view.visible.size, 'event')}`,
      actions: (
        <>
          <button className="btn btn--outline btn--sm" onClick={widenFocus} disabled={mode.steps >= deepest}>+1 step</button>
          <button className="btn btn--outline btn--sm" onClick={toggleFocus}>Show all</button>
        </>
      ),
    }
  } else if (mode.kind === 'trace') {
    notice = {
      text: `Tracing ${mode.direction === 'out' ? 'effects' : 'causes'} of ${labelOf(event)} · step ${Math.min(mode.shown, layers.length)} of ${layers.length}`,
      actions: (
        <>
          {mode.shown < layers.length && <button className="btn btn--outline btn--sm" onClick={() => setMode({ ...mode, shown: layers.length })}>Show all steps</button>}
          <button className="btn btn--outline btn--sm" onClick={stop}>Stop</button>
        </>
      ),
    }
  }

  return (
    <div className="cw-workspace" onKeyDown={key => { if (key.key === 'Escape' && (placing || mode.kind === 'picking')) stop() }}>
      <section className="cw-canvas" aria-label="Social view">
        <div className="cw-toolbar">
          <div>
            <h1 className="h3">{web.title}</h1>
            <div className="cw-meta">
              <span className={`badge ${kind === 'example' ? 'badge--neutral' : 'badge--accent'}`}>{kind === 'example' ? 'Example' : 'Draft'}</span>
              <span>
                {hiddenEvents ? `${view.visible.size} of ${web.events.length} events` : plural(web.events.length, 'event')}
                {' · '}
                {hiddenLinks ? `${view.visibleLinks.size} of ${web.links.length} links` : plural(web.links.length, 'link')}
              </span>
              {kind === 'draft' && !saveError && <span className="cw-saved">Saved in this browser</span>}
            </div>
          </div>
          <div className="cw-tools">
            <div className="cw-search" role="search">
              <IconSearch size={18} className="cw-search__icon" />
              <input className="input" type="search" placeholder="Search events" aria-label="Search events by title, date or description"
                value={query} onChange={e => setQuery(e.target.value)} onKeyDown={searchKeys} />
              {matches && (
                <ul className="cw-results" aria-label="Search results">
                  {matches.length === 0 && <li className="cw-results__none">No events match.</li>}
                  {matches.slice(0, 8).map(match => (
                    <li key={match.id}>
                      <button onClick={() => chooseResult(match.id)}>
                        <strong>{labelOf(match, 40)}</strong><span>{formatRange(match.date, match.end)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <span className="sr-only" aria-live="polite">{matches ? plural(matches.length, 'match') : ''}</span>
            </div>
            <button className={`btn btn--outline${mode.kind === 'picking' || mode.kind === 'path' ? ' is-on' : ''}`} onClick={startPath}
              aria-pressed={mode.kind === 'picking' || mode.kind === 'path'} disabled={!canConnect}>Path</button>
            {onChange && (
              <>
                <button className="btn btn--outline" onClick={() => setDialog('link')} disabled={!canConnect}
                  title={canConnect ? undefined : 'Add a second event first.'}>Connect</button>
                <button className="btn" onClick={() => setDialog('event')} disabled={full}
                  title={full ? `A web can have up to ${LIMITS.events} events.` : undefined}>+ Add event</button>
              </>
            )}
            <select className="select" aria-label="Select an event" value={event.id} onChange={e => select(e.target.value)}>
              {[...time.dated, ...time.unknown].map(item => <option key={item.id} value={item.id}>{labelOf(item, 40)}</option>)}
            </select>
          </div>
        </div>
        {saveError && <div className="alert alert--warning cw-banner" role="alert">{saveError}</div>}
        <div className="cw-notices" role="status">
          {notice && <div className="cw-notice"><span>{notice.text}</span><span className="cw-notice__actions">{notice.actions}</span></div>}
          {filter && (
            <div className="cw-notice">
              <span>Showing {typeNames[filter]} arrows only.</span>
              <span className="cw-notice__actions"><button className="btn btn--outline btn--sm" onClick={() => setFilter(null)}>All types</button></span>
            </div>
          )}
          {message && (
            <div className="cw-notice">
              <span>{message}</span>
              <span className="cw-notice__actions"><button className="btn btn--outline btn--sm" onClick={() => setMessage(null)}>OK</button></span>
            </div>
          )}
        </div>
        <div className="cw-board">
          <Graph web={web} layout={layout} compact={compact} reduced={reduced} camera={camera} view={view} selected={event.id}
            connection={connection} destination={destination} picking={mode.kind === 'picking'} placing={placing}
            onSelect={select} onCamera={setCamera} onMove={move} onResize={setBoardWidth} />
        </div>
        <div className="cw-bottom">
          <div className="legend-key cw-legend" role="group" aria-label="Show one type of arrow">
            {relationships.map(type => (
              <button key={type} className={`cw-filter${filter === type ? ' active' : ''}`} aria-pressed={filter === type}
                onClick={() => chooseFilter(type)}><LineKey type={type} /></button>
            ))}
            <span className="cw-legend__note">Circle size = number of links</span>
          </div>
          <div className="cw-view" role="group" aria-label="View controls">
            {onPositions && (
              <button className="btn btn--outline btn--sm" onClick={reflowNow} disabled={web.events.length < 2}
                title="Spread crowded events apart and draw linked events closer">Reflow</button>
            )}
            <button className="btn btn--outline btn--sm cw-zoom" aria-label="Zoom out" onClick={() => setCamera(zoomCamera(camera, area, 0.8))}
              disabled={zoom <= ZOOM.min}>−</button>
            <output className="cw-percent" aria-label="Current zoom">{percent}%</output>
            <button className="btn btn--outline btn--sm cw-zoom" aria-label="Zoom in" onClick={() => setCamera(zoomCamera(camera, area, 1.25))}
              disabled={zoom >= ZOOM.max}>+</button>
            <button className="btn btn--outline btn--sm" onClick={fit}>Fit</button>
            {onPositions && (
              <button className="btn btn--outline btn--sm" onClick={resetLayout} disabled={!positions?.[orientation]}
                title="Put every event back where it started. Nothing is deleted.">Reset layout</button>
            )}
          </div>
        </div>
        <TimelinePlayer time={time} step={step} last={last} playing={playing} onPlay={togglePlay} onSeek={seek}
          onList={() => { setPlaying(false); setDialog('order') }} onPick={id => select(id)} />
        {shown ? (
          <p className="cw-question">
            <strong>{`As of ${shortDate(time.dated[step].date)}: what was already in place?`}</strong>
            Arrows appear only once both events are on the board and someone explained the link. Happening earlier doesn’t make an event a cause.
          </p>
        ) : kind === 'example' ? (
          <p className="cw-question"><strong>Why did Britain enter the war?</strong> Compare the invasion of Belgium with the arms race. Which was the immediate trigger?</p>
        ) : web.links.length === 0 ? (
          <p className="cw-question">
            <strong>No arrows yet.</strong>
            {canConnect
              ? 'Choose Connect, pick a cause and an effect, and explain how one changed what someone wanted, could do, or chose. Dates alone don’t make a link.'
              : 'Add another event. Then use Connect to explain how one led to the other.'}
          </p>
        ) : (
          <p className="cw-question"><strong>Every arrow is an argument.</strong> Arrows appear only where you explained a cause. Position doesn’t show time.</p>
        )}
      </section>
      <aside className="cw-inspector" aria-label="Event and connection details" data-open={expanded}>
        <button className="cw-toggle" aria-controls="cw-details" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <strong>{labelOf(event, 28)} · {plural(groups.All.length, 'link')}</strong><span>{expanded ? 'Collapse' : 'Details'}</span>
        </button>
        <div className="cw-explore" role="group" aria-label={`Explore from ${labelOf(event)}`}>
          <button className={`btn btn--outline btn--sm${mode.kind === 'focus' ? ' is-on' : ''}`} aria-pressed={mode.kind === 'focus'} onClick={toggleFocus}>
            {mode.kind === 'focus' ? 'Show all' : 'Focus'}
          </button>
          <button className={`btn btn--outline btn--sm${mode.kind === 'trace' && mode.direction === 'in' ? ' is-on' : ''}`}
            aria-pressed={mode.kind === 'trace' && mode.direction === 'in'} onClick={() => trace('in')}>Trace causes</button>
          <button className={`btn btn--outline btn--sm${mode.kind === 'trace' && mode.direction === 'out' ? ' is-on' : ''}`}
            aria-pressed={mode.kind === 'trace' && mode.direction === 'out'} onClick={() => trace('out')}>Trace effects</button>
          <button className={`btn btn--outline btn--sm${mode.kind === 'picking' || mode.kind === 'path' ? ' is-on' : ''}`}
            aria-pressed={mode.kind === 'picking' || mode.kind === 'path'} onClick={startPath} disabled={!canConnect}>Path from here</button>
          {onPositions && (
            <button className={`btn btn--outline btn--sm${placing ? ' is-on' : ''}`} aria-pressed={placing}
              onClick={() => { setPlacing(!placing); setMode(mode.kind === 'picking' ? { kind: 'none' } : mode) }}
              title="Move this event without dragging: choose Move, then tap an empty spot. Shift + arrow keys also work.">Move</button>
          )}
        </div>
        <div id="cw-details" className="cw-details" key={event.id} ref={details}>
          <div className="cw-identity" aria-live="polite">
            {event.image
              ? <img src={event.image} alt={event.imageTitle ?? ''} />
              : <span className="cw-avatar" aria-hidden="true">{initialsOf(event.title)}</span>}
            <div><div className="cw-date">{formatRange(event.date, event.end)}</div><h2 className="h4">{event.title}</h2></div>
          </div>
          {mode.kind === 'path' && (
            <section className="cw-route" aria-label="Path">
              <h3 className="h5">{labelOf(event)} → {name(mode.to)}</h3>
              {mode.links ? (
                <p className="cw-route__note">One shortest path · {plural(mode.links.length, 'link')}. It follows the author’s arrows; it summarizes their reasoning and doesn’t prove what happened.</p>
              ) : (
                <p className="cw-route__note"><strong>No forward path in this web.</strong> Following the arrows{filter ? ` of this type` : ''} from {labelOf(event)} never reaches {name(mode.to)}. An earlier date alone is not a link.</p>
              )}
              <ol className="cw-steps">
                {(mode.links ?? []).map(link => (
                  <li key={linkKey(link)}>
                    <LineKey type={link.type} />
                    <strong>{name(link.from)} → {name(link.to)}</strong>
                    <p>{link.reason}</p>
                    <button className="btn btn--ghost btn--sm" onClick={() => select(link.to)}>View {name(link.to)} →</button>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {mode.kind === 'trace' && (
            <section className="cw-route" aria-label={mode.direction === 'out' ? 'Chain of effects' : 'Chain of causes'}>
              <h3 className="h5">{mode.direction === 'out' ? 'What it led to' : 'What led to it'}, step by step</h3>
              {layers.slice(0, mode.shown).map((layer, i) => (
                <div key={i} className="cw-layer">
                  <div className="eyebrow">Step {i + 1}</div>
                  <ol className="cw-steps">
                    {layer.map(step => (
                      <li key={step.id}>
                        <LineKey type={step.via.type} />
                        <strong>{name(step.via.from)} → {name(step.via.to)}</strong>
                        <p>{step.via.reason}</p>
                        <button className="btn btn--ghost btn--sm" onClick={() => select(step.id)}>Open {name(step.id)} →</button>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
              {mode.shown < layers.length && (
                <button className="btn btn--outline btn--sm" onClick={() => setMode({ ...mode, shown: mode.shown + 1 })}>Next step</button>
              )}
            </section>
          )}
          {event.description && <p>{event.description}</p>}
          {(event.source || event.credit) && (
            <div className="cw-sources">
              {event.source && <a className="link" href={event.source} target="_blank" rel="noreferrer">Historical source ↗</a>}
              {event.credit && <a className="link" href={event.credit} target="_blank" rel="noreferrer">Image credit ↗</a>}
            </div>
          )}
          {onChange && canConnect && (
            <button className="btn btn--outline btn--block cw-link-here" onClick={() => setDialog('link')}>Connect from this event</button>
          )}
          <div className="segment-group" role="group" aria-label="Relationships">
            {(['All', 'Causes', 'Effects'] as const).map(name => (
              <button key={name} className={`segment${side === name ? ' active' : ''}`} aria-pressed={side === name}
                onClick={() => { setSide(name); setConnection(null) }}>{name} {groups[name].length}</button>
            ))}
          </div>
          {groups[side].length === 0 && (
            <p className="cw-empty">{groups.All.length === 0 && !later ? 'No links. An earlier date alone is not evidence of a cause.' : groups.All.length === 0 ? 'No links on the board yet.' : `No ${side.toLowerCase()} shown in this web.`}</p>
          )}
          {groups[side].map(link => {
            const key = linkKey(link)
            const other = link.from === event.id ? link.to : link.from
            const open = connection === key
            return (
              <div key={key} className="cw-relation" ref={open ? activeRow : null}>
                <button aria-expanded={open} onClick={() => setConnection(open ? null : key)}>
                  <LineKey type={link.type} />
                  <strong>{name(link.from)} → {name(link.to)}</strong>
                  <span aria-hidden="true">{open ? '−' : '+'}</span>
                </button>
                {open && (
                  <div className="cw-reason">
                    <p>{link.reason}</p>
                    {link.source && <a className="link" href={link.source} target="_blank" rel="noreferrer">Source ↗</a>}
                    <button className="btn btn--ghost" onClick={() => select(other)}>View {name(other)} →</button>
                  </div>
                )}
              </div>
            )
          })}
          {later > 0 && (
            <p className="cw-later">{plural(later, 'more link')} {later === 1 ? 'appears' : 'appear'} when the timeline reaches {later === 1 ? 'the other event' : 'the other events'}.</p>
          )}
        </div>
      </aside>
      {dialog === 'event' && <EventDialog onClose={() => setDialog(null)} onAdd={addEvent} />}
      {dialog === 'link' && <LinkDialog web={web} from={event.id} onClose={() => setDialog(null)} onAdd={addLink} />}
      {dialog === 'order' && (
        <TimelineDialog time={time} step={step} last={last} onSeek={seek} onPick={id => select(id)}
          onMove={onChange ? moveInOrder : undefined} onClose={() => setDialog(null)} />
      )}
    </div>
  )
}
