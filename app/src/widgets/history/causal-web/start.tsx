import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { IconGraph, IconInbox, IconSearch } from '../../../components/icons'
import { ConfirmDialog, EventFields, RenameDialog } from './forms'
import type { SavedWeb } from './library'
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
  webs: SavedWeb[]
  current: string | null
  saveError?: string | null
  onOpen: (id: string) => void
  onCreate: (title: string, first: EventInput) => void
  onExample: () => void
  onImport: (web: Web) => void
  onRename: (id: string, title: string) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}

const ADDED = 'It’s added to My webs; your other webs stay as they are.'

function CreateForm({ onBack, onCreate }: { onBack: () => void; onCreate: StartProps['onCreate'] }) {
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
      <p className="helper-text">{ADDED}</p>
      <div className="cw-actions">
        <button type="button" className="btn btn--outline" onClick={onBack}>Back</button>
        <button className="btn">Create web</button>
      </div>
    </form>
  )
}

function ImportForm({ onBack, onImport }: { onBack: () => void; onImport: StartProps['onImport'] }) {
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
      <p className="muted">Load a web saved as JSON. It stays in this browser; nothing is uploaded. {ADDED}</p>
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
      <div className="cw-actions">
        <button type="button" className="btn btn--outline" onClick={onBack}>Back</button>
        <button className="btn">Import web</button>
      </div>
    </form>
  )
}

const edited = (iso: string) => {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : ` · Edited ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
}

// Every web saved in this browser, newest first, with rename, duplicate and delete.
function MyWebs({ webs, current, onOpen, onRename, onDuplicate, onDelete }: Pick<StartProps, 'webs' | 'current' | 'onOpen' | 'onRename' | 'onDuplicate' | 'onDelete'>) {
  const [renaming, setRenaming] = useState<SavedWeb | null>(null)
  const [deleting, setDeleting] = useState<SavedWeb | null>(null)
  const sorted = [...webs].sort((a, b) => b.updated.localeCompare(a.updated))
  return (
    <section className="cw-library" aria-labelledby="cw-library-title">
      <h2 className="h6 eyebrow" id="cw-library-title">My webs · saved in this browser</h2>
      <ul className="cw-webs">
        {sorted.map(saved => (
          <li key={saved.id} className={saved.id === current ? 'is-current' : undefined}>
            <button className="cw-webs__open" onClick={() => onOpen(saved.id)}>
              <strong>{saved.web.title}</strong>
              <span className="muted">
                {count(saved.web.events.length, 'event')} · {count(saved.web.links.length, 'link')}{edited(saved.updated)}
              </span>
            </button>
            <span className="cw-webs__actions">
              <button className="btn btn--ghost btn--sm" onClick={() => setRenaming(saved)} aria-label={`Rename ${saved.web.title}`}>Rename</button>
              <button className="btn btn--ghost btn--sm" onClick={() => onDuplicate(saved.id)} aria-label={`Duplicate ${saved.web.title}`}>Duplicate</button>
              <button className="btn btn--ghost btn--sm cw-danger" onClick={() => setDeleting(saved)} aria-label={`Delete ${saved.web.title}`}>Delete</button>
            </span>
          </li>
        ))}
      </ul>
      {renaming && (
        <RenameDialog title={renaming.web.title} onClose={() => setRenaming(null)}
          onSave={title => { onRename(renaming.id, title); setRenaming(null) }} />
      )}
      {deleting && (
        <ConfirmDialog title={`Delete “${deleting.web.title}”?`} confirm="Delete web" onClose={() => setDeleting(null)}
          onConfirm={() => { onDelete(deleting.id); setDeleting(null) }}>
          <p>This removes the web, its {count(deleting.web.events.length, 'event')} and {count(deleting.web.links.length, 'link')} from this browser. It can’t be undone.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}

export function StartScreen({ webs, current, saveError, onOpen, onCreate, onExample, onImport, onRename, onDuplicate, onDelete }: StartProps) {
  const [step, setStep] = useState<Step>('choose')
  const back = () => setStep('choose')
  return (
    <section className="cw-start" aria-label="Start">
      <div className="cw-start__card panel">
        {saveError && <div className="alert alert--warning" role="alert">{saveError}</div>}
        {step === 'create' && <CreateForm onBack={back} onCreate={onCreate} />}
        {step === 'import' && <ImportForm onBack={back} onImport={onImport} />}
        {step === 'choose' && (
          <>
            <h1 className="h3">Build a causal web</h1>
            <p className="lead">Did it happen first, or did it cause what came next? Add events, then draw an arrow only when you can explain the cause.</p>
            {webs.length > 0 && (
              <MyWebs webs={webs} current={current} onOpen={onOpen} onRename={onRename} onDuplicate={onDuplicate} onDelete={onDelete} />
            )}
            {webs.length > 0 && <h2 className="h6 eyebrow cw-start__new">Start another</h2>}
            <div className="cw-choices">
              <button className="selectable-card" onClick={() => setStep('create')}>
                <IconGraph size={36} className="selectable-card__icon" />
                <div className="selectable-card__title">Create a new web</div>
                <div className="selectable-card__sub">Enter events and explain the links yourself.</div>
              </button>
              <button className="selectable-card" onClick={onExample}>
                <IconSearch size={36} className="selectable-card__icon" />
                <div className="selectable-card__title">Load an example</div>
                <div className="selectable-card__sub">Explore the road to World War I. Editing makes your own copy.</div>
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
