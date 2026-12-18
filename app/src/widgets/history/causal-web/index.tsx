import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IconGraph } from '../../../components/icons'
import { HelpDialog } from './forms'
import type { SavedPositions } from './layout'
import { browserStorage, copyOfExample, duplicate, loadLibrary, newSavedWeb, saveLibrary, type Library, type SavedWeb } from './library'
import { example, type Web } from './model'
import { StartScreen } from './start'
import { freshHistory, labels, record, snapshot, travel, type History } from './undo'
import { makeEvent, type EventInput } from './validate'
import { Workspace, type UndoControls } from './workspace'
import './style.css'

type Screen = 'start' | 'web' | 'example'

/* Causal Web starts empty. Students create webs, import them, or open the
   WWI example, whose first edit makes their own copy. Every web is kept in
   this browser (see library.ts), so a refresh returns to the open one.
   Undo history lasts for the visit and belongs to the web that is open. */
export default function CausalWeb() {
  const [storage] = useState(browserStorage)
  const [library, setLibrary] = useState<Library>(() => loadLibrary(storage))
  const [screen, setScreen] = useState<Screen>(() => (library.current ? 'web' : 'start'))
  const [exampleSelected, setExampleSelected] = useState('britain')
  // Moving events in the example lasts for this visit only; the original never changes.
  const [examplePositions, setExamplePositions] = useState<SavedPositions>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [help, setHelp] = useState(false)
  const [history, setHistory] = useState<History>(() => freshHistory(library.current))
  const [intro, setIntro] = useState<string>()

  const open = library.webs.find(saved => saved.id === library.current) ?? null
  const shown: Screen = screen === 'web' && !open ? 'start' : screen
  const now = () => new Date().toISOString()

  function store(next: Library) {
    setLibrary(next)
    setSaveError(saveLibrary(storage, next))
  }

  function replaceOpen(next: SavedWeb) {
    store({ ...library, webs: library.webs.map(saved => (saved.id === next.id ? next : saved)) })
  }

  // A labeled change can be undone; a selection change is saved but not undoable.
  function update(patch: Partial<Pick<SavedWeb, 'web' | 'selected' | 'positions'>>, label?: string) {
    if (!open) return
    if (label) setHistory(record(history, open, label))
    replaceOpen({ ...open, ...patch, ...(label ? { updated: now() } : {}) })
  }

  function restore(direction: 'undo' | 'redo') {
    const step = open && travel(history, open, direction)
    if (!open || !step) return
    setHistory(step.history)
    const { web, selected, positions } = step.state
    replaceOpen({ ...open, web, selected, positions, updated: now() })
  }

  const controls: UndoControls = { ...labels(history, open?.id ?? null), onUndo: () => restore('undo'), onRedo: () => restore('redo') }

  function addWeb(saved: SavedWeb, steps: History = freshHistory(saved.id), message?: string) {
    store({ webs: [saved, ...library.webs], current: saved.id })
    setHistory(steps)
    setIntro(message)
    setScreen('web')
  }

  function create(title: string, first: EventInput) {
    const event = makeEvent(first, [])
    addWeb(newSavedWeb({ title: title.trim() || 'Untitled web', events: [event], links: [] }))
  }

  function importWeb(web: Web) {
    addWeb(newSavedWeb(web))
  }

  // The first edit to the example becomes a saved copy. Undo can step back to the untouched copy.
  function forkExample(web: Web, selected: string, label: string) {
    const title = web.title === example.title ? `${example.title} (my copy)` : web.title
    const positions = Object.keys(examplePositions).length ? examplePositions : undefined
    const saved = newSavedWeb({ ...web, title }, { selected, positions, fromExample: true })
    addWeb(saved, freshHistory(saved.id, [snapshot({ web: copyOfExample(title), selected: exampleSelected, positions }, label)]),
      'This is your own copy of the example, saved in My webs. The original stays as it was.')
  }

  function openSaved(id: string) {
    store({ ...library, current: id })
    if (history.id !== id) setHistory(freshHistory(id))
    setIntro(undefined)
    setScreen('web')
  }

  function renameSaved(id: string, title: string) {
    store({ ...library, webs: library.webs.map(saved => (saved.id === id ? { ...saved, web: { ...saved.web, title }, updated: now() } : saved)) })
  }

  function duplicateSaved(id: string) {
    const original = library.webs.find(saved => saved.id === id)
    if (original) store({ ...library, webs: [duplicate(original), ...library.webs] })
  }

  function deleteSaved(id: string) {
    store({ webs: library.webs.filter(saved => saved.id !== id), current: library.current === id ? null : library.current })
    if (history.id === id) setHistory(freshHistory(null))
  }

  return (
    <main className="cw panel">
      <header className="cw-header">
        <IconGraph size={38} color="var(--hw-red)" />
        <strong>Causal Web</strong>
        <nav aria-label="Breadcrumb"><span><Link to="/">LearnHW</Link> / </span><Link to="/history">History</Link></nav>
        <div className="cw-header__actions">
          {shown !== 'start' && <button className="btn btn--ghost" onClick={() => setScreen('start')}>My webs</button>}
          <button className="btn btn--outline" onClick={() => setHelp(true)}>How to read</button>
        </div>
      </header>
      {shown === 'start' && (
        <StartScreen webs={library.webs} current={library.current} saveError={saveError} onOpen={openSaved} onCreate={create}
          onExample={() => { setExampleSelected('britain'); setExamplePositions({}); setScreen('example') }} onImport={importWeb}
          onRename={renameSaved} onDuplicate={duplicateSaved} onDelete={deleteSaved} />
      )}
      {shown === 'example' && (
        <Workspace key="example" web={example} kind="example" selected={exampleSelected} onSelect={setExampleSelected}
          positions={examplePositions} onPositions={setExamplePositions} onChange={forkExample} />
      )}
      {shown === 'web' && open && (
        <Workspace key={open.id} web={open.web} kind="draft" selected={open.selected} saveError={saveError} intro={intro}
          onSelect={id => update({ selected: id })}
          onChange={(web, selected, label) => update({ web, selected }, label)}
          positions={open.positions} onPositions={(positions, label) => update({ positions }, label)} history={controls} />
      )}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
    </main>
  )
}