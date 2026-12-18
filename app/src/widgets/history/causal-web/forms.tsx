import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { parseBatch } from './batch'
import { LineKey } from './graph'
import { labelOf, linkKey, relationships, type Connection, type CwEvent, type Relationship, type Web } from './model'
import { duplicateWarning, linkWarnings, reasonWarnings, type Warning } from './reasoning'
import {
  LIMITS, checkEvent, checkLink, emptyEvent, formatRange, inputOf, makeEvent, makeLink,
  type EventErrors, type EventInput, type LinkErrors, type LinkInput,
} from './validate'

/* Native <dialog>: Esc, focus trapping and the backdrop come from the browser.
   Render a Modal only while it is open; unmounting closes it. */
export function Modal({ title, onClose, children, size = 'sm' }: { title: string; onClose: () => void; children: ReactNode; size?: 'sm' | 'md' }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      dialog.close()
    }
  }, [])
  return (
    <dialog ref={ref} className={`panel popup cw-dialog${size === 'sm' ? ' popup--sm' : ''}`} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="cw-dialog__body">
        <div className="popup__header">
          <h2 className="h4" id={titleId}>{title}</h2>
          <button type="button" className="btn btn--outline btn--sm popup__close" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{label}</label>
      {children}
      {error ? <div className="error-text" id={`${id}-error`}>{error}</div> : hint ? <div className="helper-text" id={`${id}-hint`}>{hint}</div> : null}
    </div>
  )
}

const described = (id: string, error?: string, hasHint = false) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : hasHint ? `${id}-hint` : undefined,
  className: `input${error ? ' is-invalid' : ''}`,
})

const DATE_HINT = 'For example 1914-06-28, 1914-06, 1914, c. 1898 or 500 BCE. Type ? if unknown.'

export function EventFields({ value, errors, onChange }: { value: EventInput; errors: EventErrors; onChange: (value: EventInput) => void }) {
  const id = useId()
  const detailErrors = Boolean(errors.end || errors.description || errors.source)
  const [more, setMore] = useState(Boolean(value.end || value.description || value.source))
  const set = (key: keyof EventInput) => (event: { target: { value: string } }) => onChange({ ...value, [key]: event.target.value })
  return (
    <>
      <Field id={`${id}-title`} label="Event title" error={errors.title} hint={`Required, up to ${LIMITS.title} characters.`}>
        <input {...described(`${id}-title`, errors.title, true)} value={value.title} onChange={set('title')} autoComplete="off" />
      </Field>
      <Field id={`${id}-date`} label="Date" error={errors.date} hint={DATE_HINT}>
        <input {...described(`${id}-date`, errors.date, true)} value={value.date} onChange={set('date')} autoComplete="off" inputMode="text" />
      </Field>
      <details className="cw-more" open={more || detailErrors} onToggle={event => setMore(event.currentTarget.open)}>
        <summary>More details (optional)</summary>
        <Field id={`${id}-end`} label="End date" error={errors.end} hint="Only for events that lasted a while.">
          <input {...described(`${id}-end`, errors.end, true)} value={value.end} onChange={set('end')} autoComplete="off" />
        </Field>
        <Field id={`${id}-description`} label="Description" error={errors.description} hint={`${value.description.trim().length}/${LIMITS.description}`}>
          <textarea {...described(`${id}-description`, errors.description, true)} className={`textarea${errors.description ? ' is-invalid' : ''}`}
            value={value.description} onChange={set('description')} rows={3} />
        </Field>
        <Field id={`${id}-source`} label="Source link" error={errors.source} hint="Where did you find this?">
          <input {...described(`${id}-source`, errors.source, true)} type="url" value={value.source} onChange={set('source')} placeholder="https://" />
        </Field>
      </details>
    </>
  )
}

// Reasoning checks: shown while writing, never blocking.
export function Warnings({ items, intro = 'Worth a second look. You can still save.' }: { items: Warning[]; intro?: string }) {
  if (!items.length) return null
  return (
    <div className="alert alert--info cw-warnings" role="status">
      <div>
        <strong>{intro}</strong>
        <ul>{items.map(item => <li key={item.kind}>{item.text}</li>)}</ul>
      </div>
    </div>
  )
}

interface EventDialogProps {
  web: Web
  editing?: CwEvent // absent when adding
  onClose: () => void
  onSave: (input: EventInput) => void
  onBatch?: () => void // switch to entering several events at once
}

export function EventDialog({ web, editing, onClose, onSave, onBatch }: EventDialogProps) {
  const [value, setValue] = useState(() => (editing ? inputOf(editing) : emptyEvent))
  const [errors, setErrors] = useState<EventErrors>({})
  const twin = duplicateWarning(web, value, editing?.id)
  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkEvent(value)
    setErrors(found)
    if (Object.keys(found).length === 0) onSave(value)
  }
  return (
    <Modal title={editing ? 'Edit event' : 'Add an event'} onClose={onClose}>
      <form className="form stack-sm" onSubmit={submit} noValidate>
        <EventFields value={value} errors={errors} onChange={setValue} />
        {twin && <Warnings items={[twin]} />}
        <p className="helper-text">
          {editing ? 'Its links stay as they are. Check that their explanations still fit.' : 'Adding an event never adds an arrow. Use Connect to explain a cause.'}
        </p>
        <div className="cw-actions">
          {onBatch && <button type="button" className="btn btn--ghost cw-actions__aside" onClick={onBatch}>Add several at once</button>}
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button className="btn">{editing ? 'Save changes' : 'Add event'}</button>
        </div>
      </form>
    </Modal>
  )
}

const definitions: Record<Relationship, string> = {
  direct: 'An action or decision that helped produce the outcome.',
  trigger: 'The immediate spark that set a change in motion.',
  condition: 'A situation that made the outcome more likely over time.',
}

type ReasonValue = Pick<LinkInput, 'type' | 'reason' | 'source'>

// Type of link, explanation and source: shared by Connect, Edit link and Add effect.
function ReasonFields({ value, errors, onChange }: { value: ReasonValue; errors: LinkErrors; onChange: (value: ReasonValue) => void }) {
  const id = useId()
  const set = (key: keyof ReasonValue) => (event: { target: { value: string } }) => onChange({ ...value, [key]: event.target.value })
  return (
    <>
      <fieldset className="cw-types" aria-describedby={errors.type ? `${id}-type-error` : undefined}>
        <legend className="label">Type of link</legend>
        {relationships.map(type => (
          <label key={type} className={`radio cw-type${value.type === type ? ' active' : ''}`}>
            <input type="radio" name={`${id}-type`} value={type} checked={value.type === type} onChange={set('type')} />
            <span><LineKey type={type} /><small>{definitions[type]}</small></span>
          </label>
        ))}
        {errors.type && <div className="error-text" id={`${id}-type-error`}>Choose a type of link.</div>}
      </fieldset>
      <Field id={`${id}-reason`} label="Explanation" error={errors.reason}
        hint="How did the cause change what someone wanted, could do, or chose? “It happened first” is not enough.">
        <textarea {...described(`${id}-reason`, errors.reason, true)} className={`textarea${errors.reason ? ' is-invalid' : ''}`}
          value={value.reason} onChange={set('reason')} rows={4} />
      </Field>
      <Field id={`${id}-source`} label="Source link (optional)" error={errors.source}>
        <input {...described(`${id}-source`, errors.source)} type="url" value={value.source} onChange={set('source')} placeholder="https://" />
      </Field>
    </>
  )
}

interface LinkDialogProps {
  web: Web
  initial: LinkInput
  editing?: string // key of the link being edited
  onClose: () => void
  onSave: (link: Connection) => void
  onEditExisting?: (key: string) => void // offered when the pair already has a link
}

export function LinkDialog({ web, initial, editing, onClose, onSave, onEditExisting }: LinkDialogProps) {
  const id = useId()
  const [value, setValue] = useState<LinkInput>(initial)
  const [errors, setErrors] = useState<LinkErrors>({})
  const set = (key: 'from' | 'to') => (event: { target: { value: string } }) => setValue({ ...value, [key]: event.target.value })
  const paired = value.from && value.to && value.from !== value.to
  const warnings = paired ? linkWarnings(web, value, editing) : reasonWarnings(value.reason)
  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkLink(web, value, editing)
    setErrors(found)
    if (Object.keys(found).length === 0) onSave(makeLink(value))
  }
  const options = web.events.map(event => <option key={event.id} value={event.id}>{labelOf(event, 40)}</option>)
  return (
    <Modal title={editing ? 'Edit link' : 'Connect a cause to an effect'} onClose={onClose} size="md">
      <form className="form stack-sm" onSubmit={submit} noValidate>
        {errors.form && (
          <div className="alert alert--warning" role="alert">
            <div>
              {errors.form}
              {onEditExisting && (
                <div><button type="button" className="btn btn--outline btn--sm cw-inline-action" onClick={() => onEditExisting(linkKey(value))}>Edit that link instead</button></div>
              )}
            </div>
          </div>
        )}
        <div className="cw-pair">
          <Field id={`${id}-from`} label="Cause" error={errors.from}>
            <select {...described(`${id}-from`, errors.from)} className={`select${errors.from ? ' is-invalid' : ''}`} value={value.from} onChange={set('from')}>
              <option value="">Choose…</option>{options}
            </select>
          </Field>
          <span aria-hidden="true" className="cw-pair__arrow">→</span>
          <Field id={`${id}-to`} label="Effect" error={errors.to}>
            <select {...described(`${id}-to`, errors.to)} className={`select${errors.to ? ' is-invalid' : ''}`} value={value.to} onChange={set('to')}>
              <option value="">Choose…</option>{options}
            </select>
          </Field>
        </div>
        <ReasonFields value={value} errors={errors} onChange={reason => setValue({ ...value, ...reason })} />
        <Warnings items={warnings} />
        <div className="cw-actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button className="btn">{editing ? 'Save link' : 'Add link'}</button>
        </div>
      </form>
    </Modal>
  )
}

// Add effect: a new event and the explained arrow to it, saved together.
export function EffectDialog({ web, cause, onClose, onSave }: {
  web: Web
  cause: CwEvent
  onClose: () => void
  onSave: (input: EventInput, link: Omit<Connection, 'from' | 'to'>) => void
}) {
  const [event, setEvent] = useState(emptyEvent)
  const [reason, setReason] = useState<ReasonValue>({ type: '', reason: '', source: '' })
  const [eventErrors, setEventErrors] = useState<EventErrors>({})
  const [linkErrors, setLinkErrors] = useState<LinkErrors>({})
  // Check the link against the web as it would be with the new event in it.
  const added = makeEvent({ ...event, title: event.title.trim() || 'New event', date: event.date.trim() || '?' }, web.events)
  const preview = { ...web, events: [...web.events, { ...added, title: event.title.trim() || 'the new event' }] }
  const link = { ...reason, from: cause.id, to: added.id }
  const twin = duplicateWarning(web, event)
  const warnings = [...(twin ? [twin] : []), ...linkWarnings(preview, link)]
  function submit(submitted: FormEvent) {
    submitted.preventDefault()
    const found = checkEvent(event)
    const problems = checkLink(preview, link)
    delete problems.form // a brand-new event can't already be linked
    setEventErrors(found)
    setLinkErrors(problems)
    if (Object.keys(found).length || Object.keys(problems).length) return
    const { type, reason: why, source } = makeLink(link)
    onSave(event, source ? { type, reason: why, source } : { type, reason: why })
  }
  return (
    <Modal title={`Add an effect of ${labelOf(cause, 40)}`} onClose={onClose} size="md">
      <form className="form stack-sm" onSubmit={submit} noValidate>
        <h3 className="h6 eyebrow cw-form-heading">The new event</h3>
        <EventFields value={event} errors={eventErrors} onChange={setEvent} />
        <h3 className="h6 eyebrow cw-form-heading">How {labelOf(cause, 40)} led to it</h3>
        <ReasonFields value={reason} errors={linkErrors} onChange={setReason} />
        <Warnings items={warnings} />
        <div className="cw-actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button className="btn">Add effect</button>
        </div>
      </form>
    </Modal>
  )
}

const BATCH_EXAMPLE = `1914-06-28 | Assassination in Sarajevo
1914-07 | The July Crisis
c. 1898 | Naval arms race
? | Secret military talks`

// Several events at once, one per line as `date | title`. Nothing is added until every line is valid.
export function BatchDialog({ web, onClose, onAdd }: { web: Web; onClose: () => void; onAdd: (events: CwEvent[]) => void }) {
  const id = useId()
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)
  const batch = parseBatch(text, web)
  const ready = batch.events.length > 0 && batch.errors === 0 && !batch.tooMany
  function submit(event: FormEvent) {
    event.preventDefault()
    setTried(true)
    if (ready) onAdd(batch.events)
  }
  return (
    <Modal title="Add several events" onClose={onClose} size="md">
      <form className="form stack-sm" onSubmit={submit} noValidate>
        <Field id={`${id}-lines`} label="One event per line: date | title"
          hint="Dates like 1914-06-28, 1914-06, 1914, c. 1898 or 500 BCE. Use ? for an unknown date.">
          <textarea {...described(`${id}-lines`, undefined, true)} className="textarea cw-code" rows={7} value={text}
            placeholder={BATCH_EXAMPLE} spellCheck={false} onChange={event => { setText(event.target.value); setTried(false) }} />
        </Field>
        {batch.rows.length > 0 && (
          <div className="cw-batch">
            <table className="table table--sm">
              <caption className="sr-only">Preview</caption>
              <thead><tr><th scope="col">Line</th><th scope="col">Date</th><th scope="col">Title</th><th scope="col">Check</th></tr></thead>
              <tbody>
                {batch.rows.map(row => (
                  <tr key={row.line} className={row.error ? 'is-error' : row.warning ? 'is-warning' : undefined}>
                    <td>{row.line}</td>
                    <td>{row.error || !row.date ? row.date : formatRange(row.date)}</td>
                    <td>{row.title}</td>
                    <td>{row.error ?? row.warning ?? 'Ready'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {batch.tooMany && <div className="alert alert--warning" role="alert">{batch.tooMany}</div>}
        {tried && !ready && !batch.tooMany && (
          <div className="alert alert--warning" role="alert">
            {batch.rows.length === 0 ? 'Type at least one line first.' : `Nothing was added. Fix ${batch.errors === 1 ? 'the line' : `the ${batch.errors} lines`} marked above first.`}
          </div>
        )}
        <p className="helper-text">This adds events only. Use Connect afterwards to explain how they’re linked.</p>
        <div className="cw-actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button className="btn">{batch.events.length > 1 ? `Add ${batch.events.length} events` : 'Add event'}</button>
        </div>
      </form>
    </Modal>
  )
}

export function ConfirmDialog({ title, children, confirm, onConfirm, onClose }: {
  title: string
  children: ReactNode
  confirm: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="stack-sm">
        {children}
        <div className="cw-actions">
          <button className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button className="btn" onClick={onConfirm}>{confirm}</button>
        </div>
      </div>
    </Modal>
  )
}

export function RenameDialog({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (title: string) => void }) {
  const id = useId()
  const [value, setValue] = useState(title)
  function submit(event: FormEvent) {
    event.preventDefault()
    onSave(value.trim().slice(0, LIMITS.webTitle) || 'Untitled web')
  }
  return (
    <Modal title="Rename web" onClose={onClose}>
      <form className="form stack-sm" onSubmit={submit} noValidate>
        <Field id={`${id}-title`} label="Web title" hint={`Up to ${LIMITS.webTitle} characters.`}>
          <input {...described(`${id}-title`, undefined, true)} value={value} maxLength={LIMITS.webTitle} autoComplete="off"
            onChange={event => setValue(event.target.value)} />
        </Field>
        <div className="cw-actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button className="btn">Save</button>
        </div>
      </form>
    </Modal>
  )
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="How to read the web" onClose={onClose}>
      <div className="cw-help stack-sm">
        <p>Choose a circle to see its causes and effects. Select an arrow to read the argument for it. With a keyboard, use Tab and Enter or Space.</p>
        <LineKey type="direct" /><p>{definitions.direct}</p>
        <LineKey type="trigger" /><p>{definitions.trigger}</p>
        <LineKey type="condition" /><p>{definitions.condition}</p>
        <p>Arrows appear only where someone wrote an explanation. Position doesn’t show time. Bigger circles have more links, not more historical importance. Pictures illustrate events; they don’t prove a connection.</p>
        <p><strong>Explore.</strong> Choose a line type in the legend to show only those arrows. <strong>Focus</strong> keeps an event and its neighbors; <strong>+1 step</strong> widens it. <strong>Trace</strong> follows causes or effects one step at a time. <strong>Path</strong> finds the shortest chain of arrows to another event; it summarizes the author’s reasoning, not proven history.</p>
        <p><strong>Move around.</strong> Drag empty space to pan, and use the wheel, a pinch or the zoom buttons to zoom. Drag an event to move it, or choose <strong>Move</strong> and tap an empty spot (Shift + arrow keys with a keyboard). <strong>Reflow</strong> tidies the layout and <strong>Reset layout</strong> undoes every move; neither changes dates or links.</p>
        <p><strong>Play time.</strong> Play, pause or drag the timeline to add events in date order. Each step is one event, not an equal stretch of time. An arrow appears only once both of its events are on the board, and only because someone explained it. <strong>Date order</strong> lists every event; events with unknown dates wait in their own tray and join at All dates.</p>
        <p><strong>Connect.</strong> Select a cause, choose <strong>Connect</strong> and tap the effect. On desktop you can also hold Shift and drag from cause to effect. Choose the type and explain why the events are linked.</p>
        <p><strong>Edit.</strong> Use the buttons under an event to edit it, delete it or add an effect. <strong>Undo</strong> (Ctrl or ⌘ + Z) reverses the last change, including a deletion. The example never changes: your first edit makes your own copy. Reasoning checks point out short or timing-only explanations, arrows that run backward in time and loops; they never grade your history.</p>
        <p><strong>My webs</strong> keeps every web you make in this browser. Nothing is uploaded.</p>
        <div className="cw-actions"><button className="btn" onClick={onClose}>Close</button></div>
      </div>
    </Modal>
  )
}