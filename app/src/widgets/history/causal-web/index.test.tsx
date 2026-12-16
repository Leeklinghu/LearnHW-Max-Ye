import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import CausalWeb from './index'
import { example, labelOf } from './model'
import { SAMPLE_JSON } from './sample'
import { parseWeb } from './validate'
import { Workspace } from './workspace'

const noop = () => {}

describe('first visit', () => {
  it('starts on an empty canvas with three ways in and no events', () => {
    const html = renderToStaticMarkup(<MemoryRouter><CausalWeb /></MemoryRouter>)
    for (const choice of ['Create a new web', 'Load an example', 'Import data']) expect(html).toContain(choice)
    expect(html).not.toContain('cw-node')
    expect(html).not.toContain('The road to World War I')
  })

  it('ships a sample import that parses and leaves one event unlinked', () => {
    const { web } = parseWeb(SAMPLE_JSON)
    expect(web?.events).toHaveLength(5)
    expect(web?.links).toHaveLength(3)
    const linked = new Set(web!.links.flatMap(link => [link.from, link.to]))
    expect(web!.events.filter(event => !linked.has(event.id)).map(event => event.title)).toEqual(['Boston Massacre'])
  })
})

describe('the example, once loaded', () => {
  it('shows the whole web with Britain selected and both explanations accessible', () => {
    const html = renderToStaticMarkup(<Workspace web={example} kind="example" selected="britain" onSelect={noop} />)
    expect(html).toContain('The road to World War I')
    expect(html.match(/<image /g)).toHaveLength(13)
    expect(html.match(/marker-end=/g)).toHaveLength(17)
    for (const event of example.events) expect(html).toContain(`aria-label="${event.title}, `)
    const byId = new Map(example.events.map(event => [event.id, event]))
    for (const { from, to } of example.links) {
      expect(html).toContain(`aria-label="${labelOf(byId.get(from)!)} → ${labelOf(byId.get(to)!)}: `)
    }
    expect(html).not.toContain('Add event')
    const inspector = html.split('<aside')[1]
    expect(inspector).toContain('Britain enters the war')
    expect(inspector).toContain('August 4, 1914')
    expect(inspector).toContain('Belgium invaded')
    expect(inspector).toContain('Arms race')
    expect(inspector).not.toContain('Titanic sinks')
  })
})

describe('a student draft', () => {
  const web = {
    title: 'Versailles',
    events: [{ id: 'armistice', title: 'Armistice', date: '1918-11-11' }, { id: 'treaty', title: 'Treaty of Versailles', date: '1919-06-28' }],
    links: [],
  }

  it('draws events as initials and no arrows until a link is explained', () => {
    const html = renderToStaticMarkup(<Workspace web={web} kind="draft" selected="treaty" onSelect={noop} onChange={noop} />)
    expect(html.match(/class="cw-node"/g)).toHaveLength(2)
    expect(html).not.toContain('marker-end=')
    expect(html).not.toContain('<image ')
    expect(html).toContain('>TV</text>')
    expect(html).toContain('No arrows yet')
    expect(html).toContain('+ Add event')
    expect(html).toContain('June 28, 1919')
  })

  it('draws exactly the links the student wrote', () => {
    const linked = { ...web, links: [{ from: 'armistice', to: 'treaty', type: 'direct' as const, reason: 'The ceasefire led to a peace conference whose terms became the treaty.' }] }
    const html = renderToStaticMarkup(<Workspace web={linked} kind="draft" selected="treaty" onSelect={noop} onChange={noop} />)
    expect(html.match(/marker-end=/g)).toHaveLength(1)
    expect(html).toContain('aria-label="Armistice → Treaty of Versailles: Direct cause"')
  })
})