import { describe, expect, it } from 'vitest'
import { addEffect, removeEvent, removeLink, replaceLink, updateEvent } from './edit'
import { example, linkKey } from './model'
import { emptyEvent } from './validate'

describe('editing events', () => {
  it('keeps the id, links and picture, and drops the short caption when the title changes', () => {
    const edited = updateEvent(example, 'britain', { ...emptyEvent, title: 'Britain declares war', date: '1914-08-04', description: 'New text' })
    const britain = edited.events.find(event => event.id === 'britain')!
    expect(britain).toMatchObject({ id: 'britain', title: 'Britain declares war', description: 'New text', image: example.events.find(e => e.id === 'britain')!.image })
    expect(britain.label).toBeUndefined()
    expect(britain.source).toBeUndefined()
    expect(edited.links).toBe(example.links)
    expect(edited.events).toHaveLength(13)
  })

  it('keeps the caption when only other fields change', () => {
    const edited = updateEvent(example, 'britain', { ...emptyEvent, title: 'Britain enters the war', date: '1914-08-04' })
    expect(edited.events.find(event => event.id === 'britain')!.label).toBe('Britain enters')
  })

  it('deleting an event deletes exactly the links that touch it', () => {
    const { web, links } = removeEvent(example, 'serbia')
    expect(links).toBe(4)
    expect(web.events.map(event => event.id)).not.toContain('serbia')
    expect(web.links).toHaveLength(13)
    expect(web.links.some(link => link.from === 'serbia' || link.to === 'serbia')).toBe(false)
    expect(example.links).toHaveLength(17)
  })

  it('deleting an unlinked event removes no links', () => {
    expect(removeEvent(example, 'titanic').links).toBe(0)
  })
})

describe('editing links', () => {
  it('replaces a link in place, even when its endpoints change', () => {
    const key = 'belgium>britain'
    const index = example.links.findIndex(link => linkKey(link) === key)
    const next = replaceLink(example, key, { from: 'france', to: 'britain', type: 'direct', reason: 'Rewritten.' })
    expect(next.links).toHaveLength(17)
    expect(linkKey(next.links[index])).toBe('france>britain')
    expect(next.links.some(link => linkKey(link) === key)).toBe(false)
  })

  it('deletes one link and keeps both events', () => {
    const next = removeLink(example, 'belgium>britain')
    expect(next.links).toHaveLength(16)
    expect(next.events).toHaveLength(13)
  })

  it('Add effect creates the event and its explained link together', () => {
    const { web, id } = addEffect(example, 'britain', { ...emptyEvent, title: 'BEF lands in France', date: '1914-08-14' },
      { type: 'direct', reason: 'Once at war, Britain sent its expeditionary force to fight beside the French.' })
    expect(id).toBe('bef-lands-in-france')
    expect(web.events.at(-1)).toMatchObject({ id, title: 'BEF lands in France' })
    expect(web.links.at(-1)).toMatchObject({ from: 'britain', to: id, type: 'direct' })
  })
})
