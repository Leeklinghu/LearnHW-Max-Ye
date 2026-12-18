import { linkKey, type Connection, type CwEvent, type Web } from './model'
import { makeEvent, type EventInput } from './validate'

/* Editing a web. Each function returns a new web and never touches dates or
   links it wasn't asked to change. All of them assume the input was checked. */

// Keep the id (links point at it) and any picture; drop the short caption if the title changed.
export function updateEvent(web: Web, id: string, input: EventInput): Web {
  return {
    ...web,
    events: web.events.map(event => {
      if (event.id !== id) return event
      const fresh = makeEvent(input, [])
      const kept: CwEvent = { ...fresh, id }
      if (event.image) Object.assign(kept, { image: event.image, imageTitle: event.imageTitle, credit: event.credit })
      if (event.label && event.title === fresh.title) kept.label = event.label
      return kept
    }),
  }
}

// Deleting an event also deletes every link that touches it.
export function removeEvent(web: Web, id: string): { web: Web; links: number } {
  const links = web.links.filter(link => link.from !== id && link.to !== id)
  return { web: { ...web, events: web.events.filter(event => event.id !== id), links }, links: web.links.length - links.length }
}

// Replace a link in place so the list order (and the inspector) stays steady.
export function replaceLink(web: Web, key: string, link: Connection): Web {
  return { ...web, links: web.links.map(old => (linkKey(old) === key ? link : old)) }
}

export function removeLink(web: Web, key: string): Web {
  return { ...web, links: web.links.filter(link => linkKey(link) !== key) }
}

// Add effect: a new event and the explained link to it, in one step.
export function addEffect(web: Web, cause: string, input: EventInput, link: Omit<Connection, 'from' | 'to'>): { web: Web; id: string } {
  const event = makeEvent(input, web.events)
  return { web: { ...web, events: [...web.events, event], links: [...web.links, { ...link, from: cause, to: event.id }] }, id: event.id }
}
