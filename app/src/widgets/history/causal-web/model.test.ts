import { describe, expect, it } from 'vitest'
import { connectionsOf, example, initialsOf, labelOf } from './model'

describe('The road to World War I', () => {
  it('separates triggers from longer-term conditions in the opening question', () => {
    const { causes, effects } = connectionsOf(example, 'britain')
    expect(causes.map(({ from, type }) => [from, type])).toEqual([
      ['belgium', 'trigger'], ['armsRace', 'condition'],
    ])
    expect(effects).toHaveLength(0)
  })

  it('distinguishes incoming and outgoing links without inventing a Titanic link', () => {
    const { causes, effects } = connectionsOf(example, 'serbia')
    expect(causes.map(link => link.from).sort()).toEqual(['backing', 'reply', 'ultimatum'])
    expect(effects.map(link => link.to)).toEqual(['mobilization'])
    expect(connectionsOf(example, 'titanic')).toEqual({ causes: [], effects: [] })
  })

  it('has a complete, credited example with 17 distinct explanations', () => {
    const ids = example.events.map(event => event.id)
    expect(new Set(ids).size).toBe(13)
    for (const event of example.events) {
      expect(event.image).toBeTruthy()
      expect(event.credit).toMatch(/^https:\/\/commons.wikimedia.org\//)
      expect(event.source).toMatch(/^https:/)
    }
    expect(example.links).toHaveLength(17)
    expect(new Set(example.links.map(link => link.reason)).size).toBe(17)
    expect(new Set(example.links.map(link => `${link.from}-${link.to}`)).size).toBe(17)
    for (const link of example.links) {
      expect(ids).toContain(link.from)
      expect(ids).toContain(link.to)
      expect(link.from).not.toBe(link.to)
      expect(link.reason.trim()).not.toBe('')
      expect(link.source).toMatch(/^https:/)
    }
  })
})

describe('labels for student events', () => {
  it('shortens long titles and builds initials for events without pictures', () => {
    expect(labelOf({ id: 'a', title: 'The Congress of Vienna redraws Europe', date: '1815' }, 16)).toBe('The Congress of…')
    expect(labelOf({ id: 'b', title: 'Short', date: '?' })).toBe('Short')
    expect(initialsOf('Treaty of Versailles')).toBe('TV')
    expect(initialsOf('The Terror')).toBe('T')
    expect(initialsOf('1848 revolutions')).toBe('1R')
    expect(initialsOf('!!')).toBe('?')
  })
})
