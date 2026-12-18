import { describe, expect, it } from 'vitest'
import { DRAFT_KEY, LIBRARY_KEY, copyOfExample, duplicate, loadLibrary, newSavedWeb, saveLibrary, type Library } from './library'
import { example } from './model'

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
  links: [{ from: 'tea', to: 'party', type: 'trigger' as const, reason: 'Colonists protested the tea tax by destroying the tea.' }],
}
const other = { title: 'Versailles', events: [{ id: 'treaty', title: 'Treaty of Versailles', date: '1919-06-28' }], links: [] }

describe('saved webs', () => {
  it('round-trips several webs, the open one, selections and moved positions', () => {
    const storage = memory()
    const a = newSavedWeb(web, { selected: 'party', positions: { landscape: { tea: [120, 80] } } })
    const b = newSavedWeb(other)
    const library: Library = { webs: [a, b], current: b.id }
    expect(saveLibrary(storage, library)).toBeNull()
    expect(JSON.parse(storage.data.get(LIBRARY_KEY)!).version).toBe(2)
    expect(loadLibrary(storage)).toEqual(library)
  })

  it('gives every web its own id and timestamps', () => {
    const a = newSavedWeb(web)
    const b = newSavedWeb(web)
    expect(a.id).not.toBe(b.id)
    expect(a.created).toBe(a.updated)
    expect(a.selected).toBe('tea')
  })

  it('drops a damaged web but keeps the others, and forgets a missing current web', () => {
    const storage = memory()
    const good = newSavedWeb(web)
    saveLibrary(storage, { webs: [good], current: good.id })
    const saved = JSON.parse(storage.data.get(LIBRARY_KEY)!)
    saved.webs.push({ id: 'broken', web: { events: [] } }, 'nonsense')
    saved.current = 'broken'
    storage.setItem(LIBRARY_KEY, JSON.stringify(saved))
    expect(loadLibrary(storage)).toEqual({ webs: [good], current: null })
  })

  it('ignores corrupt or unknown storage instead of half-loading it', () => {
    expect(loadLibrary(undefined)).toEqual({ webs: [], current: null })
    expect(loadLibrary(memory({ [LIBRARY_KEY]: '{' }))).toEqual({ webs: [], current: null })
    expect(loadLibrary(memory({ [LIBRARY_KEY]: JSON.stringify({ version: 9, webs: [] }) }))).toEqual({ webs: [], current: null })
  })

  it('keeps positions only for events that exist, with finite coordinates', () => {
    const storage = memory()
    const saved = newSavedWeb(web)
    saveLibrary(storage, { webs: [saved], current: saved.id })
    const raw = JSON.parse(storage.data.get(LIBRARY_KEY)!)
    raw.webs[0].positions = { landscape: { tea: [1, 'x'], gone: [1, 2], party: [3, 4] }, portrait: 'nope' }
    storage.setItem(LIBRARY_KEY, JSON.stringify(raw))
    expect(loadLibrary(storage).webs[0].positions).toEqual({ landscape: { party: [3, 4] } })
  })

  it('reports a storage failure instead of failing silently', () => {
    const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') } }
    const library = { webs: [newSavedWeb(web)], current: null }
    expect(saveLibrary(full, library)).toMatch(/couldn’t save/i)
    expect(saveLibrary(undefined, library)).toMatch(/couldn’t save/i)
  })
})

describe('moving from the Phase 1 single draft', () => {
  it('opens the old draft as the first saved web and leaves the old entry as a backup', () => {
    const draft = JSON.stringify({ version: 1, savedAt: '2026-12-01T10:00:00.000Z', selected: 'party', web, positions: { portrait: { tea: [5, 6] } } })
    const storage = memory({ [DRAFT_KEY]: draft })
    const library = loadLibrary(storage)
    expect(library.webs).toHaveLength(1)
    expect(library.current).toBe(library.webs[0].id)
    expect(library.webs[0]).toMatchObject({ web, selected: 'party', positions: { portrait: { tea: [5, 6] } }, updated: '2026-12-01T10:00:00.000Z' })
    expect(storage.data.get(DRAFT_KEY)).toBe(draft)
  })

  it('stops reading the old draft once the library exists, even if it is empty', () => {
    const storage = memory({ [DRAFT_KEY]: JSON.stringify({ version: 1, selected: 'tea', web }) })
    saveLibrary(storage, { webs: [], current: null })
    expect(loadLibrary(storage).webs).toEqual([])
  })

  it('ignores a damaged old draft', () => {
    expect(loadLibrary(memory({ [DRAFT_KEY]: '{' })).webs).toEqual([])
    expect(loadLibrary(memory({ [DRAFT_KEY]: JSON.stringify({ version: 1, web: { events: [] } }) })).webs).toEqual([])
  })
})

describe('copies', () => {
  it('a copy of the example keeps its pictures, captions and hand-made layout after a reload', () => {
    const storage = memory()
    const copy = newSavedWeb(copyOfExample(), { selected: 'britain', fromExample: true })
    saveLibrary(storage, { webs: [copy], current: copy.id })
    const stored = storage.data.get(LIBRARY_KEY)!
    // Pictures are stored by name, not by a build-specific file address.
    expect(stored).toContain('"picture":"britain"')
    expect(stored).not.toContain('"image"')
    const loaded = loadLibrary(storage).webs[0]
    expect(loaded.web.events).toEqual(example.events)
    expect(loaded.web.links).toEqual(example.links)
    expect(loaded.web.preset).toBe(example.preset)
    expect(loaded.web.title).toBe('The road to World War I (my copy)')
  })

  it('copying the example never shares objects with the original', () => {
    const copy = copyOfExample()
    copy.events[0].title = 'Changed'
    copy.links[0].reason = 'Changed'
    expect(example.events[0].title).not.toBe('Changed')
    expect(example.links[0].reason).not.toBe('Changed')
  })

  it('duplicating a web gives a new id and title and copies its layout', () => {
    const saved = newSavedWeb(web, { selected: 'party', positions: { landscape: { tea: [1, 2] } } })
    const copy = duplicate(saved)
    expect(copy.id).not.toBe(saved.id)
    expect(copy.web.title).toBe('Revolution (copy)')
    expect(copy.web.events).toEqual(saved.web.events)
    expect(copy.web.events[0]).not.toBe(saved.web.events[0])
    expect(copy.positions).toEqual(saved.positions)
    expect(copy.positions).not.toBe(saved.positions)
    expect(copy.selected).toBe('party')
  })

  it('an imported web cannot smuggle in pictures that aren’t built in', () => {
    const storage = memory()
    const saved = newSavedWeb(web)
    saveLibrary(storage, { webs: [saved], current: saved.id })
    const raw = JSON.parse(storage.data.get(LIBRARY_KEY)!)
    raw.webs[0].web.events[0].picture = 'https://example.com/tracker.png'
    raw.webs[0].web.events[0].image = 'https://example.com/tracker.png'
    storage.setItem(LIBRARY_KEY, JSON.stringify(raw))
    expect(loadLibrary(storage).webs[0].web.events[0].image).toBeUndefined()
  })
})
