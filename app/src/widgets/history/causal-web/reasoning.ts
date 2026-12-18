import { shortestPath } from './explore'
import { labelOf, linkKey, type Web } from './model'
import { endsBefore, spanOf, type EventInput } from './validate'

/* Reasoning checks. They are warnings, never errors: they coach the writer
   but don't grade historical accuracy, and saving is always allowed. */

export interface Warning { kind: 'short' | 'timing' | 'order' | 'cycle' | 'duplicate'; text: string }

export const MIN_WORDS = 8
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length

// “It happened first” is order, not cause.
const TIMING = /\b(happened|came|occurred|took place|was|were)\s+(first|before|earlier|beforehand|prior)\b|\bpreceded\b/i
// Weaker timing words only count when nothing else explains a change.
const SEQUENCE = /\b(then|after that|afterwards?|later|next|followed)\b/i
const CAUSAL = /\b(because|so|since|therefore|thus|made|make|caused?|led|lead|forced?|allowed?|let|gave|give|convinced?|persuaded?|pressured?|pressure|decided?|chose|choose|wanted?|feared?|fear|enabled?|prompted?|provoked?|encouraged?|helped?|meant|turned|pushed|threat\w*|angered|weakened|strengthened|reduced|raised|increased)\b/i

export function reasonWarnings(reason: string): Warning[] {
  const found: Warning[] = []
  const n = words(reason)
  if (n > 0 && n < MIN_WORDS) {
    found.push({ kind: 'short', text: `The explanation has ${n} ${n === 1 ? 'word' : 'words'}. Can you say how the cause changed what someone wanted, could do, or chose?` })
  }
  if (TIMING.test(reason) || (SEQUENCE.test(reason) && !CAUSAL.test(reason))) {
    found.push({ kind: 'timing', text: 'This explanation leans on timing. Coming earlier doesn’t make an event a cause; say what it changed.' })
  }
  return found
}

/* Warnings for a link as written: short or timing-only reasoning, an effect
   that clearly ended before its cause began, or a loop back to the cause.
   `editing` is the key of the link being changed, if any. */
export function linkWarnings(web: Web, link: { from: string; to: string; reason: string }, editing?: string): Warning[] {
  const found = reasonWarnings(link.reason)
  const byId = new Map(web.events.map(event => [event.id, event]))
  const cause = byId.get(link.from)
  const effect = byId.get(link.to)
  if (!cause || !effect || cause.id === effect.id) return found

  // Overlapping, incomplete or approximate dates are never treated as a contradiction.
  const a = spanOf(cause)
  const b = spanOf(effect)
  if (a && b && !a.approx && !b.approx && endsBefore(b, a)) {
    found.push({ kind: 'order', text: `${labelOf(effect)} ended before ${labelOf(cause)} began, by the dates in this web. Check the dates or the direction of the arrow.` })
  }

  const others = web.links.filter(other => linkKey(other) !== editing && linkKey(other) !== linkKey(link))
  const back = shortestPath(others, effect.id, cause.id)
  if (back) {
    const chain = [effect.id, ...back.map(step => step.to)].map(id => labelOf(byId.get(id)!)).join(' → ')
    found.push({ kind: 'cycle', text: `This closes a loop: ${chain} already leads back to the cause. Loops can be real, but check each step.` })
  }
  return found
}

// Same title and date as another event: probably entered twice, but allowed.
export function duplicateWarning(web: Web, input: Pick<EventInput, 'title' | 'date'>, editing?: string): Warning | null {
  const title = input.title.trim().toLowerCase()
  const date = input.date.trim().toLowerCase()
  if (!title) return null
  const twin = web.events.find(event => event.id !== editing && event.title.trim().toLowerCase() === title && event.date.trim().toLowerCase() === date)
  return twin ? { kind: 'duplicate', text: `“${twin.title}” already has this title and date. Add it anyway only if it’s a different event.` } : null
}
