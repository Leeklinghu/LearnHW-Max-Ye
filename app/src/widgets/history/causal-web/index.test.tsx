import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import History from '../../../history/History'
import Home from '../../../pages/Home'
import { homeCamera } from './camera'
import { viewOf } from './explore'
import { Graph } from './graph'
import CausalWeb from './index'
import { graphLayout } from './layout'
import { newSavedWeb } from './library'
import { example, labelOf } from './model'
import { SAMPLE_JSON } from './sample'
import { StartScreen } from './start'
import { parseWeb } from './validate'
import { Workspace } from './workspace'

const noop = () => {}

describe('Causal Web entry points', () => {
  it.each([
    ['Home', Home, 'Featured widgets'],
    ['History', History, 'Tools &amp; Maps'],
  ] as const)('links directly from %s', (_, Page, heading) => {
    const html = renderToStaticMarkup(<MemoryRouter><Page /></MemoryRouter>)
    const section = html.split(`${heading}</h2>`)[1]?.split('<h2')[0]
    const card = section?.split('</a>').find(link => link.includes('href="/history/causal-web"'))
    expect(card).toContain('Open Causal Web')
  })
})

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

describe('exploring the board', () => {
  const layout = graphLayout(example, false)
  const draw = (view: ReturnType<typeof viewOf>) => renderToStaticMarkup(
    <Graph web={example} layout={layout} compact={false} reduced={false} camera={homeCamera(layout)} view={view}
      selected="sarajevo" connection={null} picking={false} placing={false} onSelect={noop} onCamera={noop} onMove={noop} />,
  )

  it('Focus draws only Sarajevo, its neighbors and the arrows between them', () => {
    const html = draw(viewOf(example, 'sarajevo', null, { kind: 'focus', steps: 1 }))
    expect(html.match(/class="cw-node"/g)).toHaveLength(3)
    expect(html.match(/marker-end=/g)).toHaveLength(3)
    expect(draw(viewOf(example, 'sarajevo', null, { kind: 'focus', steps: 2 })).match(/class="cw-node"/g)).toHaveLength(6)
  })

  it('the type filter hides other arrows but keeps every event', () => {
    const html = draw(viewOf(example, 'sarajevo', 'trigger', { kind: 'none' }))
    expect(html.match(/class="cw-node"/g)).toHaveLength(13)
    expect(html.match(/marker-end=/g)).toHaveLength(example.links.filter(link => link.type === 'trigger').length)
  })

  it('draws a moved event where the student put it, and offers Reflow and Reset only when moving is possible', () => {
    const moved = renderToStaticMarkup(<Workspace web={example} kind="example" selected="britain" onSelect={noop}
      positions={{ landscape: { titanic: [500, 250] } }} onPositions={noop} />)
    expect(moved).toContain('data-id="titanic" transform="translate(500 250)"')
    expect(moved).toContain('>Reflow</button>')
    expect(moved).toMatch(/<button[^>]*>Reset layout<\/button>/)
    expect(moved).not.toMatch(/<button[^>]*disabled=""[^>]*>Reset layout/)

    const fresh = renderToStaticMarkup(<Workspace web={example} kind="example" selected="britain" onSelect={noop} onPositions={noop} />)
    expect(fresh).toMatch(/<button[^>]*disabled=""[^>]*>Reset layout/)
    const fixed = renderToStaticMarkup(<Workspace web={example} kind="example" selected="britain" onSelect={noop} />)
    expect(fixed).not.toContain('Reflow')
    expect(fixed).toContain('Focus')
  })
})
describe('the timeline player', () => {
  it('starts at All dates with one slider step per event', () => {
    const html = renderToStaticMarkup(<Workspace web={example} kind="example" selected="britain" onSelect={noop} />)
    const player = html.split('aria-label="Timeline"')[1]
    expect(player).toContain('aria-label="Play timeline"')
    expect(player).toContain('All dates')
    expect(player).toMatch(/type="range"[^>]*max="12"/)
    expect(player).toContain('Date order')
    expect(player.match(/<i /g)).toHaveLength(13)
    expect(player).not.toContain('Date unknown')
  })

  it('keeps undated events in a tray and lists the select menu in date order', () => {
    const web = {
      title: 'Revolution',
      events: [
        { id: 'massacre', title: 'Boston Massacre', date: '?' },
        { id: 'party', title: 'Boston Tea Party', date: '1773-12-16' },
        { id: 'stamp', title: 'Stamp Act', date: '1765-03-22' },
      ],
      links: [],
    }
    const html = renderToStaticMarkup(<Workspace web={web} kind="draft" selected="party" onSelect={noop} onChange={noop} />)
    expect(html).toContain('Date unknown')
    expect(html).toMatch(/class="chip"[^>]*>Boston Massacre</)
    // Two dated steps plus All dates.
    expect(html).toMatch(/type="range"[^>]*max="2"/)
    const menu = html.split('aria-label="Select an event"')[1].split('</select>')[0]
    expect(menu.indexOf('Stamp Act')).toBeLessThan(menu.indexOf('Boston Tea Party'))
    expect(menu.indexOf('Boston Tea Party')).toBeLessThan(menu.indexOf('Boston Massacre'))
  })

  it('cannot play a web with a single event', () => {
    const web = { title: 'One', events: [{ id: 'a', title: 'A', date: '1900' }], links: [] }
    const html = renderToStaticMarkup(<Workspace web={web} kind="draft" selected="a" onSelect={noop} onChange={noop} />)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Play timeline"/)
  })
})

describe('editing', () => {
  const web = {
    title: 'Versailles',
    events: [{ id: 'armistice', title: 'Armistice', date: '1918-11-11' }, { id: 'treaty', title: 'Treaty of Versailles', date: '1919-06-28' }],
    links: [{ from: 'armistice', to: 'treaty', type: 'direct' as const, reason: 'The ceasefire led to a peace conference whose terms became the treaty.' }],
  }
  const history = { onUndo: noop, onRedo: noop }

  it('offers edit, delete, Add effect and Connect for the selected event, plus Undo and Redo', () => {
    const html = renderToStaticMarkup(<Workspace web={web} kind="draft" selected="treaty" onSelect={noop} onChange={noop} history={history} />)
    for (const label of ['>Edit event<', '>Add effect<', '>Connect from here<', '>Delete event<', '>Rename<']) expect(html).toContain(label)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Undo"/)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Redo"/)
  })

  it('names what Undo and Redo would do', () => {
    const html = renderToStaticMarkup(<Workspace web={web} kind="draft" selected="treaty" onSelect={noop} onChange={noop}
      history={{ ...history, undo: 'delete “Armistice”', redo: 'rename the web' }} />)
    expect(html).toContain('aria-label="Undo delete “Armistice”"')
    expect(html).toContain('aria-label="Redo rename the web"')
    expect(html).not.toMatch(/disabled=""[^>]*aria-label="Undo/)
  })

  it('won’t delete the last event of a web', () => {
    const one = { title: 'One', events: [web.events[0]], links: [] }
    const html = renderToStaticMarkup(<Workspace web={one} kind="draft" selected="armistice" onSelect={noop} onChange={noop} />)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Delete event<\/button>/)
  })

  it('the example shows edit tools that make a copy, and no Undo of its own', () => {
    const html = renderToStaticMarkup(<Workspace web={example} kind="example" selected="britain" onSelect={noop} onChange={noop} />)
    expect(html).toContain('Editing makes your own copy')
    expect(html).toContain('+ Add event')
    expect(html).toContain('>Edit event<')
    expect(html).not.toContain('>Undo<')
    expect(html).not.toContain('Saved in this browser')
  })

  it('shows a first message, such as after the example was copied', () => {
    const html = renderToStaticMarkup(<Workspace web={web} kind="draft" selected="treaty" onSelect={noop} onChange={noop} intro="This is your own copy." />)
    expect(html).toContain('This is your own copy.')
  })
})

describe('My webs', () => {
  it('lists every saved web with its counts and rename, duplicate and delete', () => {
    const a = newSavedWeb({ title: 'Versailles', events: [{ id: 'a', title: 'A', date: '1919' }], links: [] })
    const b = newSavedWeb(example)
    const html = renderToStaticMarkup(
      <StartScreen webs={[a, b]} current={a.id} onOpen={noop} onCreate={noop} onExample={noop} onImport={noop}
        onRename={noop} onDuplicate={noop} onDelete={noop} />,
    )
    expect(html).toContain('My webs')
    expect(html).toContain('Versailles')
    expect(html).toContain('1 event · 0 links')
    expect(html).toContain('13 events · 17 links')
    for (const action of ['Rename', 'Duplicate', 'Delete']) expect(html).toContain(`aria-label="${action} Versailles"`)
    expect(html).toContain('Create a new web')
  })

  it('shows only the three ways in when nothing is saved', () => {
    const html = renderToStaticMarkup(
      <StartScreen webs={[]} current={null} onOpen={noop} onCreate={noop} onExample={noop} onImport={noop}
        onRename={noop} onDuplicate={noop} onDelete={noop} />,
    )
    expect(html).not.toContain('My webs')
  })
})
