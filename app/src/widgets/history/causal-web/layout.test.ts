import { describe, expect, it } from 'vitest'
import { example, linkKey, type Connection, type Web } from './model'
import { arrowPath, graphLayout, keepInside, placeNodes, reflow } from './layout'

function expectSeparateAndInside(web: Web, compact: boolean) {
  const { nodes, width, height } = graphLayout(web, compact)
  const ids = web.events.map(event => event.id)
  expect(Object.keys(nodes).sort()).toEqual([...ids].sort())
  for (const id of ids) {
    const { x, y, r } = nodes[id]
    expect(Math.min(x, width - x, y, height - y), id).toBeGreaterThan(r)
    for (const other of ids.filter(key => key !== id)) {
      const next = nodes[other]
      expect(Math.hypot(next.x - x, next.y - y), `${id} / ${other}`).toBeGreaterThan(r + next.r + 20)
    }
  }
  return { nodes, width, height }
}

const numbers = (path: string) => path.match(/-?\d+(?:\.\d+)?/g)!.map(Number)

for (const compact of [false, true]) {
  describe(compact ? 'example in portrait' : 'example in landscape', () => {
    const { nodes } = graphLayout(example, compact)
    const bend = (link: Connection) => example.preset![compact ? 'portrait' : 'landscape'].bend?.[linkKey(link)]

    it('keeps the circular portraits separate and inside the canvas', () => {
      expect(nodes.serbia.r).toBeGreaterThan(nodes.britain.r)
      expect(nodes.britain.r).toBeGreaterThan(nodes.titanic.r)
      expectSeparateAndInside(example, compact)
    })

    it('points each curve toward the edge of its effect, not underneath the photo', () => {
      for (const link of example.links) {
        const start = nodes[link.from]
        const end = nodes[link.to]
        const [x, y, , , tx, ty] = numbers(arrowPath(start, end, bend(link)))
        expect(Math.hypot(x - start.x, y - start.y)).toBeGreaterThan(start.r)
        expect(Math.hypot(tx - end.x, ty - end.y)).toBeGreaterThan(end.r + 4)
        expect(Math.hypot(tx - end.x, ty - end.y)).toBeLessThan(end.r + 14)
      }
    })

    it('keeps arrowheads clear of count badges, captions and outgoing arrows', () => {
      for (const link of example.links) {
        const node = nodes[link.to]
        const [, , cx, cy, x, y] = numbers(arrowPath(nodes[link.from], node, bend(link)))
        const length = Math.hypot(cx - x, cy - y)
        for (const step of [0, 6, 12]) {
          const dx = x - node.x + step * (cx - x) / length
          const dy = y - node.y + step * (cy - y) / length
          expect.soft(Math.hypot(dx - node.badge.x, dy - node.badge.y), `${linkKey(link)} badge`).toBeGreaterThan(compact ? 15 : 17)
          expect.soft(dy, `${linkKey(link)} caption`).toBeLessThan(node.r + 2)
        }
        for (const effect of example.links.filter(next => next.from === link.to)) {
          const [sx, sy] = numbers(arrowPath(node, nodes[effect.to], bend(effect)))
          expect.soft(Math.hypot(sx - x, sy - y), `arrows at ${link.to}`).toBeGreaterThan(12)
        }
      }
    })
  })
}

const event = (id: string, date = '?') => ({ id, title: `Event ${id}`, date })
const chain = (count: number): Web => ({
  title: 'Chain',
  events: Array.from({ length: count }, (_, i) => event(String(i))),
  links: Array.from({ length: count - 1 }, (_, i) => ({ from: String(i), to: String(i + 1), type: 'direct' as const, reason: 'Because.' })),
})

describe('automatic layout for student webs', () => {
  const webs: Record<string, Web> = {
    'one event': { title: 'One', events: [event('a')], links: [] },
    'two unlinked events': { title: 'Two', events: [event('a', '1900'), event('b', '1950')], links: [] },
    'the example without its preset': { ...example, preset: undefined },
    'a 50-event chain': chain(50),
    'a cycle': { title: 'Cycle', events: [event('a'), event('b'), event('c')], links: [
      { from: 'a', to: 'b', type: 'direct', reason: 'x' }, { from: 'b', to: 'c', type: 'direct', reason: 'x' }, { from: 'c', to: 'a', type: 'direct', reason: 'x' },
    ] },
    '50 unlinked events': { title: 'Loose', events: Array.from({ length: 50 }, (_, i) => event(String(i))), links: [] },
  }

  for (const [name, web] of Object.entries(webs)) {
    for (const compact of [false, true]) {
      it(`places ${name} without overlaps (${compact ? 'portrait' : 'landscape'})`, () => {
        expectSeparateAndInside(web, compact)
      })
    }
  }

  it('puts causes before their effects and keeps unlinked events apart', () => {
    const web: Web = {
      title: 'Order',
      events: [event('loose'), event('effect'), event('cause')],
      links: [{ from: 'cause', to: 'effect', type: 'trigger', reason: 'x' }],
    }
    const wide = graphLayout(web, false).nodes
    expect(wide.cause.x).toBeLessThan(wide.effect.x)
    expect(wide.loose.x).toBeGreaterThan(wide.effect.x)
    const tall = graphLayout(web, true).nodes
    expect(tall.cause.y).toBeLessThan(tall.effect.y)
    expect(tall.loose.y).toBeGreaterThan(tall.effect.y)
  })

  it('keeps a lone event a sensible size on a wide canvas', () => {
    const { width, nodes } = graphLayout(webs['one event'], false)
    expect(width).toBeGreaterThanOrEqual(900)
    expect(nodes.a.r).toBe(28)
  })

  describe('Reflow', () => {
    for (const [name, web] of Object.entries({ ...webs, 'the example': example })) {
      for (const compact of [false, true]) {
        it(`spreads ${name} without overlaps and stays inside (${compact ? 'portrait' : 'landscape'})`, () => {
          const layout = graphLayout(web, compact)
          const positions = reflow(layout, web.links)
          expect(Object.keys(positions).sort()).toEqual(web.events.map(event => event.id).sort())
          const { nodes } = placeNodes(layout, positions)
          for (const a of Object.values(nodes)) {
            expect(Math.min(a.x, layout.width - a.x, a.y, layout.height - a.y), a.id).toBeGreaterThan(a.r)
            for (const b of Object.values(nodes)) {
              if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} / ${b.id}`).toBeGreaterThan(a.r + b.r + 20)
            }
          }
        })
      }
    }

    it('is repeatable and never touches the web itself', () => {
      const before = JSON.stringify(example)
      const layout = graphLayout(example, false)
      expect(reflow(layout, example.links)).toEqual(reflow(layout, example.links))
      expect(JSON.stringify(example)).toBe(before)
    })

    it('moves only the events that were placed by hand', () => {
      const layout = graphLayout(example, false)
      const placed = placeNodes(layout, { titanic: [500, 250], gone: [1, 1] })
      expect(placed.nodes.titanic).toMatchObject({ x: 500, y: 250, r: layout.nodes.titanic.r })
      expect(placed.nodes.britain).toBe(layout.nodes.britain)
      expect(placed.nodes).not.toHaveProperty('gone')
    })

    it('keeps a dragged event and its caption on the board', () => {
      const layout = graphLayout(example, false)
      const { r } = layout.nodes.titanic
      expect(keepInside(layout, 'titanic', -500, 99999)).toEqual([r + 16, layout.height - r - 36])
      expect(keepInside(layout, 'titanic', 400.04, 300)).toEqual([400, 300])
    })
  })
})

describe('a copy of the example with events added', () => {
  it('keeps the hand-made positions and adds new events below, inside the board and apart', () => {
    const added = Array.from({ length: 7 }, (_, i) => ({ id: `new${i}`, title: `New ${i}`, date: '1915' }))
    const web = { ...example, events: [...example.events, ...added] }
    for (const compact of [false, true]) {
      const before = graphLayout(example, compact)
      const after = graphLayout(web, compact)
      expect(after.nodes.sarajevo.x).toBe(before.nodes.sarajevo.x)
      expect(after.nodes.sarajevo.y).toBe(before.nodes.sarajevo.y)
      expect(after.height).toBeGreaterThan(before.height)
      for (const { id } of added) expect(after.nodes[id].y).toBeGreaterThan(before.height)
      expectSeparateAndInside(web, compact)
    }
  })
})
