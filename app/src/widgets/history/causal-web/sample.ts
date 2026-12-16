// A small, real example of the import format. The Boston Massacre is deliberately unlinked.
export const SAMPLE_JSON = JSON.stringify({
  title: 'Toward the American Revolution',
  events: [
    { id: 'stamp-act', title: 'Stamp Act', date: '1765-03-22' },
    { id: 'massacre', title: 'Boston Massacre', date: '1770-03-05', description: 'British soldiers fired on a crowd in Boston, killing five people.' },
    { id: 'tea-act', title: 'Tea Act', date: '1773-05-10' },
    { id: 'tea-party', title: 'Boston Tea Party', date: '1773-12-16' },
    { id: 'coercive', title: 'Coercive Acts', date: '1774' },
  ],
  links: [
    { from: 'tea-act', to: 'tea-party', type: 'trigger', reason: 'The Tea Act made taxed East India Company tea cheaper. Boston radicals treated accepting it as conceding Parliament’s right to tax them, so they destroyed the cargo.' },
    { from: 'tea-party', to: 'coercive', type: 'direct', reason: 'Parliament punished Massachusetts by closing Boston’s port until the destroyed tea was paid for.' },
    { from: 'stamp-act', to: 'tea-party', type: 'condition', reason: 'Stamp Act protests spread the idea of no taxation without representation and built resistance groups that colonists used again against the tea tax.' },
  ],
}, null, 2)
