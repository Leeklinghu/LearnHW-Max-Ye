import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IconGraph } from '../../../components/icons'
import { browserStorage, loadDraft, saveDraft, type Draft } from './draft'
import { HelpDialog } from './forms'
import type { SavedPositions } from './layout'
import { example, type Web } from './model'
import { StartScreen } from './start'
import { makeEvent, type EventInput } from './validate'
import { Workspace } from './workspace'
import './style.css'

type Screen = 'start' | 'draft' | 'example'

/* Causal Web starts empty. Students create a web, import one, or open the
   read-only WWI example. Their own web is kept as one draft in localStorage,
   so a refresh returns straight to it. */
export default function CausalWeb() {
  const [storage] = useState(browserStorage)
  const [draft, setDraft] = useState<Draft | null>(() => loadDraft(storage))
  const [screen, setScreen] = useState<Screen>(draft ? 'draft' : 'start')
  const [exampleSelected, setExampleSelected] = useState('britain')
  // Moving events in the example lasts for this visit only; the original never changes.
  const [examplePositions, setExamplePositions] = useState<SavedPositions>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [help, setHelp] = useState(false)

  function commit(next: Draft) {
    setDraft(next)
    setSaveError(saveDraft(storage, next))
  }

  function create(title: string, first: EventInput) {
    const event = makeEvent(first, [])
    commit({ web: { title: title.trim() || 'Untitled web', events: [event], links: [] }, selected: event.id })
    setScreen('draft')
  }

  function importWeb(web: Web) {
    commit({ web, selected: web.events[0].id })
    setScreen('draft')
  }

  return (
    <main className="cw panel">
      <header className="cw-header">
        <IconGraph size={38} color="var(--hw-red)" />
        <strong>Causal Web</strong>
        <nav aria-label="Breadcrumb"><span><Link to="/">LearnHW</Link> / </span><Link to="/history">History</Link></nav>
        <div className="cw-header__actions">
          {screen !== 'start' && <button className="btn btn--ghost" onClick={() => setScreen('start')}>New or open</button>}
          <button className="btn btn--outline" onClick={() => setHelp(true)}>How to read</button>
        </div>
      </header>
      {screen === 'start' && (
        <StartScreen draft={draft} onResume={() => setScreen('draft')} onCreate={create}
          onExample={() => { setExampleSelected('britain'); setExamplePositions({}); setScreen('example') }} onImport={importWeb} />
      )}
      {screen === 'example' && (
        <Workspace key="example" web={example} kind="example" selected={exampleSelected} onSelect={setExampleSelected}
          positions={examplePositions} onPositions={setExamplePositions} />
      )}
      {screen === 'draft' && draft && (
        <Workspace key="draft" web={draft.web} kind="draft" selected={draft.selected} saveError={saveError}
          onSelect={id => commit({ ...draft, selected: id })}
          onChange={(web, selected) => commit({ ...draft, web, selected })}
          positions={draft.positions} onPositions={positions => commit({ ...draft, positions })} />
      )}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
    </main>
  )
}
