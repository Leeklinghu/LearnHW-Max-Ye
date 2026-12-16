import { useLayoutEffect, useRef, useState } from 'react'
import { LinkDialog, EventDialog } from './forms'
import { Graph, LineKey } from './graph'
import { connectionsOf, initialsOf, labelOf, linkKey, type Connection, type Web } from './model'
import { LIMITS, formatRange, makeEvent, type EventInput } from './validate'

type Filter = 'All' | 'Causes' | 'Effects'

interface WorkspaceProps {
  web: Web
  kind: 'example' | 'draft'
  selected: string
  onSelect: (id: string) => void
  // Present only for an editable draft.
  onChange?: (web: Web, selected: string) => void
  saveError?: string | null
}

export function Workspace({ web, kind, selected, onSelect, onChange, saveError }: WorkspaceProps) {
  const [connection, setConnection] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('All')
  const [expanded, setExpanded] = useState(false)
  const [dialog, setDialog] = useState<'event' | 'link' | null>(null)
  const details = useRef<HTMLDivElement>(null)
  const activeRow = useRef<HTMLDivElement>(null)

  const byId = new Map(web.events.map(event => [event.id, event]))
  const event = byId.get(selected) ?? web.events[0]
  const { causes, effects } = connectionsOf(web, event.id)
  const groups = { All: [...causes, ...effects], Causes: causes, Effects: effects }
  const full = web.events.length >= LIMITS.events
  const canConnect = web.events.length >= 2

  // Reveal the explanation inside the phone sheet without moving the graph.
  useLayoutEffect(() => {
    const sheet = details.current
    if (!sheet || !expanded) return
    const row = activeRow.current
    sheet.scrollTop = row ? row.offsetTop : 0
  }, [connection, expanded, selected])

  function select(id: string, link?: string) {
    onSelect(id)
    setConnection(link ?? null)
    setFilter('All')
    setExpanded(true)
  }

  function addEvent(input: EventInput) {
    const added = makeEvent(input, web.events)
    onChange!({ ...web, events: [...web.events, added] }, added.id)
    setDialog(null)
    setConnection(null)
  }

  function addLink(link: Connection) {
    onChange!({ ...web, links: [...web.links, link] }, link.to)
    setDialog(null)
    setConnection(linkKey(link))
    setFilter('All')
    setExpanded(true)
  }

  return (
    <div className="cw-workspace">
      <section className="cw-canvas" aria-label="Social view">
        <div className="cw-toolbar">
          <div>
            <h1 className="h3">{web.title}</h1>
            <div className="cw-meta">
              <span className={`badge ${kind === 'example' ? 'badge--neutral' : 'badge--accent'}`}>{kind === 'example' ? 'Example' : 'Draft'}</span>
              <span>{web.events.length} {web.events.length === 1 ? 'event' : 'events'} · {web.links.length} {web.links.length === 1 ? 'link' : 'links'}</span>
              {kind === 'draft' && !saveError && <span className="cw-saved">Saved in this browser</span>}
            </div>
          </div>
          <div className="cw-tools">
            {onChange && (
              <>
                <button className="btn" onClick={() => setDialog('event')} disabled={full}
                  title={full ? `A web can have up to ${LIMITS.events} events.` : undefined}>+ Add event</button>
                <button className="btn btn--outline" onClick={() => setDialog('link')} disabled={!canConnect}
                  title={canConnect ? undefined : 'Add a second event first.'}>Connect</button>
              </>
            )}
            <select className="select" aria-label="Select an event" value={event.id} onChange={e => select(e.target.value)}>
              {web.events.map(item => <option key={item.id} value={item.id}>{labelOf(item, 40)}</option>)}
            </select>
          </div>
        </div>
        {saveError && <div className="alert alert--warning cw-banner" role="alert">{saveError}</div>}
        <div className="cw-board">
          <Graph web={web} selected={event.id} connection={connection} onSelect={select} />
        </div>
        <div className="legend-key cw-legend">
          <LineKey type="direct" /><LineKey type="trigger" /><LineKey type="condition" />
          <span>Circle size = number of links</span>
        </div>
        {kind === 'example' ? (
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
          <strong>{labelOf(event, 28)} · {groups.All.length} {groups.All.length === 1 ? 'link' : 'links'}</strong><span>{expanded ? 'Collapse' : 'Details'}</span>
        </button>
        <div id="cw-details" className="cw-details" key={event.id} ref={details}>
          <div className="cw-identity" aria-live="polite">
            {event.image
              ? <img src={event.image} alt={event.imageTitle ?? ''} />
              : <span className="cw-avatar" aria-hidden="true">{initialsOf(event.title)}</span>}
            <div><div className="cw-date">{formatRange(event.date, event.end)}</div><h2 className="h4">{event.title}</h2></div>
          </div>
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
              <button key={name} className={`segment${filter === name ? ' active' : ''}`} aria-pressed={filter === name}
                onClick={() => { setFilter(name); setConnection(null) }}>{name} {groups[name].length}</button>
            ))}
          </div>
          {groups[filter].length === 0 && (
            <p className="cw-empty">{groups.All.length === 0 ? 'No links. An earlier date alone is not evidence of a cause.' : `No ${filter.toLowerCase()} shown in this web.`}</p>
          )}
          {groups[filter].map(link => {
            const key = linkKey(link)
            const other = link.from === event.id ? link.to : link.from
            const open = connection === key
            return (
              <div key={key} className="cw-relation" ref={open ? activeRow : null}>
                <button aria-expanded={open} onClick={() => setConnection(open ? null : key)}>
                  <LineKey type={link.type} />
                  <strong>{labelOf(byId.get(link.from)!)} → {labelOf(byId.get(link.to)!)}</strong>
                  <span aria-hidden="true">{open ? '−' : '+'}</span>
                </button>
                {open && (
                  <div className="cw-reason">
                    <p>{link.reason}</p>
                    {link.source && <a className="link" href={link.source} target="_blank" rel="noreferrer">Source ↗</a>}
                    <button className="btn btn--ghost" onClick={() => select(other)}>View {labelOf(byId.get(other)!)} →</button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </aside>
      {dialog === 'event' && <EventDialog onClose={() => setDialog(null)} onAdd={addEvent} />}
      {dialog === 'link' && <LinkDialog web={web} from={event.id} onClose={() => setDialog(null)} onAdd={addLink} />}
    </div>
  )
}
