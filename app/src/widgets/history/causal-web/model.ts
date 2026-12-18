import alliances from './images/alliances.jpg'
import armsRace from './images/armsRace.jpg'
import titanic from './images/titanic.jpg'
import sarajevo from './images/sarajevo.jpg'
import backing from './images/backing.jpg'
import ultimatum from './images/ultimatum.jpg'
import reply from './images/reply.jpg'
import serbia from './images/serbia.jpg'
import mobilization from './images/mobilization.jpg'
import russia from './images/russia.jpg'
import belgium from './images/belgium.jpg'
import britain from './images/britain.jpg'
import france from './images/france.jpg'

// Built-in pictures by name. A saved copy of the example stores the name, not
// the file address, which changes whenever the site is rebuilt.
export const pictures: Record<string, string> = {
  alliances, armsRace, titanic, sarajevo, backing, ultimatum, reply, serbia, mobilization, russia, belgium, britain, france,
}
export const pictureName = (url: string) => Object.keys(pictures).find(name => pictures[name] === url)


export type Relationship = 'direct' | 'trigger' | 'condition'
export const relationships: Relationship[] = ['direct', 'trigger', 'condition']

export interface CwEvent {
  id: string
  title: string
  date: string // '?' when unknown
  end?: string
  description?: string
  source?: string
  label?: string // short caption under the circle
  image?: string
  imageTitle?: string
  credit?: string
}

export interface Connection {
  from: string
  to: string
  type: Relationship
  reason: string
  source?: string
}

// Hand-tuned positions for a built-in web. Student webs are arranged automatically.
export interface Placement {
  width: number
  height: number
  at: Record<string, [number, number]>
  badgeLeft?: string[]
  badgeBelow?: string[]
  bend?: Record<string, number> // keyed by linkKey
}

export interface Web {
  title: string
  events: CwEvent[]
  links: Connection[]
  preset?: { landscape: Placement; portrait: Placement }
}

export const linkKey = (link: Pick<Connection, 'from' | 'to'>) => `${link.from}>${link.to}`

// Put the immediate trigger first when comparing it with longer-term causes.
export function connectionsOf(web: Web, id: string) {
  const rank = { trigger: 0, direct: 1, condition: 2 }
  return {
    causes: web.links.filter(link => link.to === id).sort((a, b) => rank[a.type] - rank[b.type]),
    effects: web.links.filter(link => link.from === id),
  }
}

export function labelOf(event: CwEvent, max = 22) {
  const text = event.label ?? event.title
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

export function initialsOf(title: string) {
  const words = title.match(/[\p{L}\p{N}]+/gu) ?? ['?']
  const minor = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'the', 'to'])
  const main = words.filter(word => !minor.has(word.toLowerCase()))
  return (main.length ? main : words).slice(0, 2).map(word => word[0].toUpperCase()).join('')
}

const outbreak = 'https://www.iwm.org.uk/history/first-world-war/outbreak'
const julyCrisis = 'https://en.wikipedia.org/wiki/July_Crisis'

// The pictures illustrate the events; they are not evidence for a causal link.
const exampleEvents: CwEvent[] = [
  {
    id: 'alliances', label: 'Alliances form', title: 'European alliances take shape',
    date: '1882', end: '1907', source: outbreak,
    description: 'Rival agreements linked governments across Europe. They influenced later choices without making war inevitable.',
    image: alliances, imageTitle: 'A new legend in an old dress · Puck illustration',
    credit: 'https://commons.wikimedia.org/wiki/File:A_new_legend_in_an_old_dress_-_Keppler._LCCN2012647516.jpg',
  },
  {
    id: 'armsRace', label: 'Arms race', title: 'Europe’s arms race',
    date: 'c. 1898', end: '1914', source: outbreak,
    description: 'Competition over military strength intensified distrust. Governments invested heavily in preparing for a possible war.',
    image: armsRace, imageTitle: 'Naval rivalry · Puck cover, 1909',
    credit: 'https://commons.wikimedia.org/wiki/File:Naval-race-1909.jpg',
  },
  {
    id: 'titanic', label: 'Titanic sinks', title: 'The Titanic sinks',
    date: '1912-04-15', source: 'https://en.wikipedia.org/wiki/RMS_Titanic',
    description: 'This disaster happened earlier. What evidence would connect it to the July Crisis? The example deliberately leaves it unlinked.',
    image: titanic, imageTitle: 'RMS Titanic',
    credit: 'https://commons.wikimedia.org/wiki/File:RMS_Titanic_3_(cropped_to_ship).jpg',
  },
  {
    id: 'sarajevo', label: 'Sarajevo', title: 'Assassination in Sarajevo',
    date: '1914-06-28', source: outbreak,
    description: 'Archduke Franz Ferdinand and his wife Sophie were killed during a visit to Sarajevo. Austria-Hungary blamed Serbia.',
    image: sarajevo, imageTitle: 'Franz Ferdinand',
    credit: 'https://commons.wikimedia.org/wiki/File:Franz_ferdinand.jpg',
  },
  {
    id: 'backing', label: 'German backing', title: 'Germany backs Austria-Hungary',
    date: '1914-07-05', source: julyCrisis,
    description: 'On July 5–6, Berlin assured Vienna of support if it acted against Serbia. Historians call this the “blank cheque.”',
    image: backing, imageTitle: 'Wilhelm II',
    credit: 'https://commons.wikimedia.org/wiki/File:Kaiser_Wilhelm_II_of_Germany_-_1902.jpg',
  },
  {
    id: 'ultimatum', label: 'Ultimatum', title: 'Ultimatum to Serbia',
    date: '1914-07-23', source: outbreak,
    description: 'Austria-Hungary gave Serbia 48 hours to respond to demands that challenged Serbian sovereignty.',
    image: ultimatum, imageTitle: 'A 1914 telegram, shown for context',
    credit: 'https://commons.wikimedia.org/wiki/File:TelegramWW1.jpg',
  },
  {
    id: 'reply', label: 'Serbia replies', title: 'Serbia replies',
    date: '1914-07-25', source: julyCrisis,
    description: 'Serbia accepted many demands but qualified others. Austria-Hungary broke off diplomatic relations.',
    image: reply, imageTitle: 'Nikola Pašić',
    credit: 'https://commons.wikimedia.org/wiki/File:NikolaPasic--balkancockpitpol00pric_0191.png',
  },
  {
    id: 'serbia', label: 'War on Serbia', title: 'Austria-Hungary declares war on Serbia',
    date: '1914-07-28', source: outbreak,
    description: 'Vienna rejected Serbia’s response to the ultimatum and chose war. A regional crisis now put Russia under pressure to act.',
    image: serbia, imageTitle: 'Franz Joseph I',
    credit: 'https://commons.wikimedia.org/wiki/File:Emperor_Francis_Joseph.jpg',
  },
  {
    id: 'mobilization', label: 'Russia mobilizes', title: 'Russia orders mobilization',
    date: '1914-07-30', source: outbreak,
    description: 'Russia ordered general mobilization. What its leaders saw as a precaution looked threatening to Germany.',
    image: mobilization, imageTitle: 'Nicholas II',
    credit: 'https://commons.wikimedia.org/wiki/File:Nicholas_II,_Russian_Emperor_(cropped_2).jpg',
  },
  {
    id: 'russia', label: 'War on Russia', title: 'Germany declares war on Russia',
    date: '1914-08-01', source: outbreak,
    description: 'Germany declared war after its demand for Russia to halt mobilization expired.',
    image: russia, imageTitle: 'Mobilization announcement in Berlin',
    credit: 'https://commons.wikimedia.org/wiki/File:Mobilization_order_is_read_out_in_Berlin,_1_August_1914.jpg',
  },
  {
    id: 'belgium', label: 'Belgium invaded', title: 'Germany invades Belgium',
    date: '1914-08-04', source: outbreak,
    description: 'German forces crossed neutral Belgium to reach France. The invasion changed the debate in Britain.',
    image: belgium, imageTitle: 'Albert I of Belgium',
    credit: 'https://commons.wikimedia.org/wiki/File:Albert_I_Koning_der_Belgen.jpg',
  },
  {
    id: 'britain', label: 'Britain enters', title: 'Britain enters the war',
    date: '1914-08-04', source: outbreak,
    description: 'Britain declared war on Germany after its demand that Germany respect Belgian neutrality went unanswered.',
    image: britain, imageTitle: 'Herbert Asquith',
    credit: 'https://commons.wikimedia.org/wiki/File:Herbert_Henry_Asquith.jpg',
  },
  {
    id: 'france', label: 'War on France', title: 'Germany declares war on France',
    date: '1914-08-03', source: outbreak,
    description: 'The conflict spread west as Germany declared war on France, Russia’s ally.',
    image: france, imageTitle: 'French general mobilization poster',
    credit: 'https://commons.wikimedia.org/wiki/File:Affiche_%E2%80%9Cordre_de_mobilisation_g%C3%A9n%C3%A9rale%E2%80%9D_1_-_Archives_Nationales_-_AE-II-3598.jpg',
  },
]

const exampleLinks: Connection[] = [
  {
    from: 'alliances', to: 'backing', type: 'condition', source: outbreak,
    reason: 'Germany wanted to preserve its partnership with Austria-Hungary. That commitment made backing Vienna more attractive than leaving it isolated.',
  },
  {
    from: 'alliances', to: 'mobilization', type: 'condition', source: outbreak,
    reason: 'Russia’s ties to France reduced its fear of facing Germany alone. Supporting Serbia still required a separate political decision.',
  },
  {
    from: 'alliances', to: 'russia', type: 'condition', source: outbreak,
    reason: 'Germany’s ties to Vienna raised the perceived cost of standing aside as Russia mobilized against its ally.',
  },
  {
    from: 'armsRace', to: 'mobilization', type: 'condition', source: outbreak,
    reason: 'Competitive military preparations made Russian leaders fear that delaying their own mobilization would leave them at a disadvantage.',
  },
  {
    from: 'armsRace', to: 'britain', type: 'condition', source: outbreak,
    reason: 'Years of naval rivalry made British leaders more wary of German power. The invasion of Belgium turned that anxiety into a decision.',
  },
  {
    from: 'sarajevo', to: 'backing', type: 'trigger', source: outbreak,
    reason: 'After the assassination, Austria-Hungary sought an assurance of German support before confronting Serbia. Berlin agreed.',
  },
  {
    from: 'sarajevo', to: 'ultimatum', type: 'trigger', source: outbreak,
    reason: 'The assassination gave Vienna grounds to demand that Serbia suppress anti-Austrian activity and help investigate the attack.',
  },
  {
    from: 'backing', to: 'ultimatum', type: 'direct', source: outbreak,
    reason: 'With Berlin promising support, Vienna felt able to risk a confrontation and issue unusually severe demands.',
  },
  {
    from: 'backing', to: 'serbia', type: 'direct', source: outbreak,
    reason: 'German backing made the danger of Russian intervention seem more manageable to Vienna, reducing a major obstacle to declaring war.',
  },
  {
    from: 'ultimatum', to: 'reply', type: 'direct', source: outbreak,
    reason: 'The two-day deadline forced the Serbian government to make its concessions and objections explicit in a formal reply.',
  },
  {
    from: 'ultimatum', to: 'serbia', type: 'direct', source: outbreak,
    reason: 'The demands left Serbia little room to accept them all. Vienna used the gap between those demands and the reply to justify war.',
  },
  {
    from: 'reply', to: 'serbia', type: 'trigger', source: outbreak,
    reason: 'Vienna treated Serbia’s reservations as a rejection. This provided the immediate pretext for a decision Austrian leaders already favored.',
  },
  {
    from: 'serbia', to: 'mobilization', type: 'direct', source: outbreak,
    reason: 'The threat to Serbia increased pressure on Russia to protect its Balkan partner. Russian leaders chose to mobilize their forces.',
  },
  {
    from: 'mobilization', to: 'russia', type: 'direct', source: outbreak,
    reason: 'German leaders interpreted Russian mobilization as a threat. When Russia did not meet Berlin’s demand to stand down, Germany declared war.',
  },
  {
    from: 'russia', to: 'france', type: 'direct', source: outbreak,
    reason: 'German leaders expected France to support Russia. War with Russia brought their plan for an early offensive in the west into play.',
  },
  {
    from: 'france', to: 'belgium', type: 'direct', source: outbreak,
    reason: 'Germany sought a rapid advance into France. Its leaders chose a route through Belgium despite Belgian neutrality.',
  },
  {
    from: 'belgium', to: 'britain', type: 'trigger', source: outbreak,
    reason: 'Britain had guaranteed Belgian neutrality. The invasion helped resolve a divided cabinet’s debate in favor of intervention.',
  },
]

const exampleBends = { 'ultimatum>reply': -0.05, 'mobilization>russia': -0.05 }

export const example: Web = {
  title: 'The road to World War I',
  events: exampleEvents,
  links: exampleLinks,
  preset: {
    landscape: {
      width: 960, height: 502,
      at: {
        sarajevo: [78, 168], backing: [248, 80], alliances: [466, 64],
        ultimatum: [174, 286], serbia: [382, 226], reply: [320, 420],
        mobilization: [594, 221], russia: [702, 74], france: [882, 151],
        belgium: [768, 294], britain: [874, 421], armsRace: [554, 416], titanic: [82, 416],
      },
      badgeLeft: ['belgium'], badgeBelow: ['ultimatum'], bend: exampleBends,
    },
    // Portrait bends the chain down the screen instead of shrinking it to phone width.
    portrait: {
      width: 396, height: 658,
      at: {
        sarajevo: [60, 54], backing: [196, 53], alliances: [338, 52],
        ultimatum: [64, 183], serbia: [194, 208], reply: [63, 310],
        mobilization: [198, 350], russia: [333, 286], france: [333, 427],
        belgium: [212, 482], britain: [121, 593], armsRace: [54, 451], titanic: [329, 584],
      },
      badgeLeft: ['belgium', 'mobilization', 'britain', 'france'], badgeBelow: ['ultimatum', 'reply'], bend: exampleBends,
    },
  },
}
