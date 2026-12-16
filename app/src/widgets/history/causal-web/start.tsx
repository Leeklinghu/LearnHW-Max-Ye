import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { IconGraph, IconInbox, IconSearch } from '../../../components/icons'
import type { Draft } from './draft'
import { EventFields } from './forms'
import type { Web } from './model'
import { SAMPLE_JSON } from './sample'
import { LIMITS, checkEvent, emptyEvent, parseWeb, type EventErrors, type EventInput } from './validate'


const FORMAT = `{
  "title": "My web",                       // optional
  "events": [                              // 1–50 events
    { "id": "a", "title": "Event A", "date": "1914-06-28" },
    { "id": "b", "title": "Event B" }      // no date = unknown
  ],
  "links": [                               // optional
    { "from": "a", "to": "b", "type": "trigger",
      "reason": "How A changed what someone wanted, could do, or chose." }
  ]
}`

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

type Step = 'choose' | 'create' | 'import'

interface StartProps {
  draft: Draft | null
  onResume: () => void
  onCreate: (title: string, first: EventInput) => void
  onExample: () => void
  onImport: (web: Web) => void
}

function Replaces({ draft }: { draft: Draft | null }) {
  if (!draft) return null
  return (
    <div className="alert alert--warning" role="note">
      This replaces your saved draft “{draft.web.title}” ({count(draft.web.events.length, 'event')}). Load the example instead if you want to keep it.
    </div>
  )
}

function CreateForm({ draft, onBack, onCreate }: { draft: Draft | null; onBack: () => void; onCreate: StartProps['onCreate'] }) {
  const id = useId()
  const [title, setTitle] = useState('')
  const [first, setFirst] = useState(emptyEvent)
  const [errors, setErrors] = useState<EventErrors>({})
  function submit(event: FormEvent) {
    event.preventDefault()
    const found = checkEvent(first)
    setErrors(found)
    if (Object.keys(found).length === 0) onCreate(title, first)
  }
  return (
    <form className="form stack-sm cw-start__form" onSubmit={submit} noValidate>
      <h2 className="h4">Create a new web</h2>
      <div className="field">
        <label className="label" htmlFor={`${id}-web`}>Web title (optional)</label>
        <input className="input" id={`${id}-web`} value={title} maxLength={LIMITS.webTitle} placeholder="Untitled web" onChange={e => setTitle(e.target.value)} />
      </div>
      <h3 className="h6 eyebrow">First event</h3>
      <EventFields value={first} errors={errors} onChange={setFirst} />
      <Replaces draft={draft} />
      <div className="cw-actions">
        <button type="button" className="btn btn--outline" onClick={onBack}>Back</button>
        <button className="btn">{draft ? 'Replace draft and create' : 'Create web'}</button>
      </div>
    </form>
  )
}

function ImportForm({ draft, onBack, onImport }: { draft: Draft | null; onBack: () => void; onImport: StartProps['onImport'] }) {
  const id = useId()
  const [json, setJson] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 1_000_000) return setErrors(['That file is larger than 1 MB. A 50-event web is far smaller.'])
    setJson(await file.text())
    setErrors([])
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!json.trim()) return setErrors(['Choose a file or paste JSON first.'])
    const result = parseWeb(json)
    if (result.web) onImport(result.web)
    else setErrors(result.errors!)
  }
  const shown = errors.slice(0, 8)
  return (
    <form className="form stack-sm cw-start__form" onSubmit={submit} noValidate>
      <h2 className="h4">Import data</h2>
      <p className="muted">Load a web saved as JSON. It stays in this browser; nothing is uploaded.</p>
      <div className="field">
        <label className="label" htmlFor={`${id}-file`}>JSON file</label>
        <input className="input-file" id={`${id}-file`} type="file" accept=".json,application/json" onChange={readFile} />
      </div>
      <div className="field">
        <label className="label" htmlFor={`${id}-json`}>Or paste JSON</label>
        <textarea className={`textarea cw-code${errors.length ? ' is-invalid' : ''}`} id={`${id}-json`} rows={8} value={json}
          spellCheck={false} onChange={e => { setJson(e.target.value); setErrors([]) }}
          aria-describedby={errors.length ? `${id}-errors` : undefined} />
      </div>
      {shown.length > 0 && (
        <div className="alert alert--warning cw-errors" role="alert" id={`${id}-errors`}>
          <div>
            <strong>Nothing was imported. Fix these first:</strong>
            <ul>{shown.map(message => <li key={message}>{message}</li>)}</ul>
            {errors.length > shown.length && <div>…and {errors.length - shown.length} more.</div>}
          </div>
        </div>
      )}
      <details className="cw-more">
        <summary>File format</summary>
        <p className="helper-text">Types: <code>direct</code>, <code>trigger</code> or <code>condition</code>. Optional event fields: <code>end</code>, <code>description</code>, <code>source</code>. A file without links shows events with no arrows.</p>
        <pre className="code-block"><code>{FORMAT}</code></pre>
        <button type="button" className="btn btn--outline btn--sm" onClick={() => { setJson(SAMPLE_JSON); setErrors([]) }}>Paste a sample web</button>
      </details>
      <Replaces draft={draft} />
      <div className="cw-actions">
        <button type="button" className="btn btn--outline" onClick={onBack}>Back</button>
        <button className="btn">{draft ? 'Replace draft and import' : 'Import web'}</button>
      </div>
    </form>
  )
}

export function StartScreen({ draft, onResume, onCreate, onExample, onImport }: StartProps) {
  const [step, setStep] = useState<Step>('choose')
  const back = () => setStep('choose')
  return (
    <section className="cw-start" aria-label="Start">
      <div className="cw-start__card panel">
        {step === 'create' && <CreateForm draft={draft} onBack={back} onCreate={onCreate} />}
        {step === 'import' && <ImportForm draft={draft} onBack={back} onImport={onImport} />}
        {step === 'choose' && (
          <>
            <h1 className="h3">Build a causal web</h1>
            <p className="lead">Did it happen first, or did it cause what came next? Add events, then draw an arrow only when you can explain the cause.</p>
            {draft && (
              <button className="cw-resume" onClick={onResume}>
                <span><span className="eyebrow">Saved in this browser</span><strong>{draft.web.title}</strong>
                  <span className="muted">{count(draft.web.events.length, 'event')} · {count(draft.web.links.length, 'link')}</span></span>
                <span className="btn" aria-hidden="true">Resume</span>
              </button>
            )}
            <div className="cw-choices">
              <button className="selectable-card" onClick={() => setStep('create')}>
                <IconGraph size={36} className="selectable-card__icon" />
                <div className="selectable-card__title">Create a new web</div>
                <div className="selectable-card__sub">Enter events and explain the links yourself.</div>
              </button>
              <button className="selectable-card" onClick={onExample}>
                <IconSearch size={36} className="selectable-card__icon" />
                <div className="selectable-card__title">Load an example</div>
                <div className="selectable-card__sub">Explore the road to World War I.</div>
              </button>
              <button className="selectable-card" onClick={() => setStep('import')}>
                <IconInbox size={36} className="selectable-card__icon" />
                <div className="selectable-card__title">Import data</div>
                <div className="selectable-card__sub">Load a web from a JSON file.</div>
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}