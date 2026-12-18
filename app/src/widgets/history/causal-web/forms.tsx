import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { LineKey } from './graph'
import { labelOf, relationships, type Connection, type Relationship, type Web } from './model'
import { LIMITS, checkEvent, checkLink, emptyEvent, makeLink, type EventErrors, type EventInput, type LinkErrors } from './validate'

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

export function EventDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (input: EventInput) => void }) {
  const [value, setValue] = useState(emptyEvent)
  const [errors, setErrors] = useState<EventErrors>({})
  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkEvent(value)
    setErrors(found)
    if (Object.keys(found).length === 0) onAdd(value)
  }
  return (
    <Modal title="Add an event" onClose={onClose}>
      <form className="form stack-sm" onSubmit={submit} noValidate>
        <EventFields value={value} errors={errors} onChange={setValue} />
        <p className="helper-text">Adding an event never adds an arrow. Use Connect to explain a cause.</p>
        <div className="cw-actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button className="btn">Add event</button>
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

export function LinkDialog({ web, from, onClose, onAdd }: { web: Web; from: string; onClose: () => void; onAdd: (link: Connection) => void }) {
  const id = useId()
  const [value, setValue] = useState({ from, to: '', type: '' as Relationship | '', reason: '', source: '' })
  const [errors, setErrors] = useState<LinkErrors>({})
  const set = (key: keyof typeof value) => (event: { target: { value: string } }) => setValue({ ...value, [key]: event.target.value })
  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkLink(web, value)
    setErrors(found)
    if (Object.keys(found).length === 0) onAdd(makeLink(value))
  }
  const options = web.events.map(event => <option key={event.id} value={event.id}>{labelOf(event, 40)}</option>)
  return (
    <Modal title="Connect a cause to an effect" onClose={onClose} size="md">
      <form className="form stack-sm" onSubmit={submit} noValidate>
        {errors.form && <div className="alert alert--warning" role="alert">{errors.form}</div>}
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
        <div className="cw-actions">
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button className="btn">Add link</button>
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
        <div className="cw-actions"><button className="btn" onClick={onClose}>Close</button></div>
      </div>
    </Modal>
  )
}