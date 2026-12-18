import { describe, expect, it } from 'vitest'
import { DRAFT_KEY, loadDraft, saveDraft } from './draft'

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
  }
}

const web = {
  title: 'Revolution',
  events: [{ id: 'tea', title: 'Tea Act', date: '1773-05-10' }, { id: 'party', title: 'Boston Tea Party', date: '1773-12-16' }],
  links: [{ from: 'tea', to: 'party', type: 'trigger' as const, reason: 'Colonists protested the tea tax.' }],
}

describe('local draft', () => {
  it('round-trips the web and the selected event', () => {
    const storage = memory()
    expect(saveDraft(storage, { web, selected: 'party' })).toBeNull()
    expect(JSON.parse(storage.data.get(DRAFT_KEY)!).version).toBe(1)
    expect(loadDraft(storage)).toEqual({ web, selected: 'party' })
  })

  it('falls back to the first event when the saved selection no longer exists', () => {
    const storage = memory()
    saveDraft(storage, { web, selected: 'gone' })
    expect(loadDraft(storage)?.selected).toBe('tea')
  })

  it('ignores missing, corrupt or invalid drafts', () => {
    expect(loadDraft(undefined)).toBeNull()
    expect(loadDraft(memory())).toBeNull()
    expect(loadDraft(memory({ [DRAFT_KEY]: '{' }))).toBeNull()
    expect(loadDraft(memory({ [DRAFT_KEY]: JSON.stringify({ version: 1, web: { events: [] } }) }))).toBeNull()
    expect(loadDraft(memory({ [DRAFT_KEY]: JSON.stringify({ version: 2, web }) }))).toBeNull()
  })

  it('keeps moved positions for events that exist and drops damaged ones', () => {
    const storage = memory()
    const positions = { landscape: { tea: [120, 80] as [number, number] }, portrait: { party: [50, 60] as [number, number] } }
    saveDraft(storage, { web, selected: 'tea', positions })
    expect(loadDraft(storage)).toEqual({ web, selected: 'tea', positions })

    const saved = JSON.parse(storage.data.get(DRAFT_KEY)!)
    saved.positions = { landscape: { tea: [1, 'x'], gone: [1, 2], party: [3, 4] }, portrait: 'nope' }
    storage.setItem(DRAFT_KEY, JSON.stringify(saved))
    expect(loadDraft(storage)?.positions).toEqual({ landscape: { party: [3, 4] } })
    saved.positions = { landscape: { gone: [1, 2] } }
    storage.setItem(DRAFT_KEY, JSON.stringify(saved))
    expect(loadDraft(storage)).toEqual({ web, selected: 'tea' })
  })

  it('reports a storage failure instead of failing silently', () => {
    const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') } }
    expect(saveDraft(full, { web, selected: 'tea' })).toMatch(/couldn’t save/i)
    expect(saveDraft(undefined, { web, selected: 'tea' })).toMatch(/couldn’t save/i)
  })
})
