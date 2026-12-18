import { Modal } from './forms'
import { labelOf, type CwEvent } from './model'
import { ties, type Chronology } from './timeline'
import { formatRange, shortDate } from './validate'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
      {playing ? <><rect x="4" y="3" width="4" height="14" rx="1" /><rect x="12" y="3" width="4" height="14" rx="1" /></> : <path d="M5 3.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 5 3.2Z" />}
    </svg>
  )
}

interface PlayerProps {
  time: Chronology
  step: number
  last: number
  playing: boolean
  onPlay: () => void
  onSeek: (step: number) => void
  onList: () => void
  onPick: (id: string) => void
}

/* Play, pause or scrub through the events in date order. Each slider step is
   one event, not an equal stretch of time. Undated events wait in a tray and
   join the board only at All dates. */
export function TimelinePlayer({ time, step, last, playing, onPlay, onSeek, onList, onPick }: PlayerProps) {
  const { dated, unknown } = time
  const all = step >= last
  const now: CwEvent | undefined = dated[step]
  const pct = (index: number) => `${last > 0 ? (100 * index) / last : 0}%`
  const quarter = (k: number) => Math.round(((dated.length - 1) * k) / 4)
  const marks = dated.length ? [...new Set([0, quarter(1), quarter(2), quarter(3), dated.length - 1])] : []

  return (
    <section className="cw-time" aria-label="Timeline">
      <div className="cw-player">
        <button className="btn cw-play" onClick={onPlay} disabled={last < 1} aria-label={playing ? 'Pause timeline' : 'Play timeline'}
          title={last < 1 ? 'Add events with dates to play the timeline.' : undefined}>
          <PlayIcon playing={playing} />
        </button>
        <div className="cw-readout" role="status">
          <strong>{all ? 'All dates' : now ? shortDate(now.date) : 'All dates'}</strong>
          <small>{all
            ? `${plural(dated.length + unknown.length, 'event')}${unknown.length ? ` · ${unknown.length} undated` : ''}`
            : `${step + 1} of ${plural(dated.length, 'dated event')}`}</small>
        </div>
        <div className="cw-rail">
          <div className="cw-track" aria-hidden="true">
            <div className="cw-track__fill" style={{ width: pct(step) }} />
            {dated.map((event, index) => (
              <i key={event.id} className={index < step || all ? 'is-past' : index === step ? 'is-now' : undefined} style={{ left: pct(index) }} />
            ))}
            {unknown.length > 0 && <i className={`cw-track__all${all ? ' is-now' : ''}`} style={{ left: '100%' }} />}
          </div>
          <input type="range" className="range" min={0} max={last} step={1} value={step} disabled={last < 1}
            aria-label="Show events up to" aria-valuetext={all ? 'All dates' : now ? `${now.title}, ${formatRange(now.date, now.end)}` : undefined}
            onChange={event => onSeek(Number(event.target.value))} />
          <div className="cw-marks" aria-hidden="true">
            {marks.map((index, i) => (
              <span key={index} className={i === 0 ? 'is-first' : i === marks.length - 1 && !unknown.length ? 'is-last' : 'is-middle'}
                style={{ left: pct(index) }}>{shortDate(dated[index].date)}</span>
            ))}
            {unknown.length > 0 && <span className="is-last" style={{ left: '100%' }}>All dates</span>}
          </div>
        </div>
        <button className="btn btn--outline cw-order-button" onClick={onList} disabled={!dated.length && !unknown.length}>Date order</button>
      </div>
      {unknown.length > 0 && (
        <div className="cw-tray" role="group" aria-label="Events with unknown dates">
          <span className="cw-tray__label">Date unknown</span>
          {unknown.map(event => (
            <button key={event.id} className={`chip${all ? '' : ' is-waiting'}`} onClick={() => onPick(event.id)}>{labelOf(event, 28)}</button>
          ))}
          <span className="cw-tray__note">{all ? 'On the board, but never at a guessed date.' : 'Shown with All dates, never at a guessed date.'}</span>
        </div>
      )}
    </section>
  )
}

interface ListProps {
  time: Chronology
  step: number
  last: number
  onSeek: (step: number) => void
  onPick: (id: string) => void
  onMove?: (id: string, direction: -1 | 1) => void // drafts only
  onClose: () => void
}

// Every event in date order. Choosing one shows the web as it stood then.
export function TimelineDialog({ time, step, last, onSeek, onPick, onMove, onClose }: ListProps) {
  const { dated, unknown } = time
  return (
    <Modal title="Events in date order" onClose={onClose} size="md">
      <div className="stack-sm">
        <p className="cw-order__intro">
          Choose an event to see the web as it stood on that date. Events with the same date
          {onMove ? ' can be put in order with the arrows.' : ' keep the order the web lists them.'}
          {' '}An earlier date alone doesn’t make an event a cause.
        </p>
        {dated.length > 0 && (
          <ol className="cw-order">
            {dated.map((event, index) => {
              const tied = ties(time, index)
              const now = index === step && step < last
              return (
                <li key={event.id} className={now ? 'is-now' : undefined}>
                  <button className="cw-order__event" onClick={() => { onSeek(index); onClose() }} aria-current={now ? 'step' : undefined}>
                    <span className="cw-date">{formatRange(event.date, event.end)}</span>
                    <strong>{event.title}</strong>
                  </button>
                  {(tied.up || tied.down) && <span className="badge badge--neutral">Same date</span>}
                  {onMove && (tied.up || tied.down) && (
                    <span className="cw-order__moves">
                      <button className="btn btn--outline btn--sm" disabled={!tied.up} onClick={() => onMove(event.id, -1)}
                        aria-label={`Move ${labelOf(event, 40)} earlier among events with the same date`}>↑</button>
                      <button className="btn btn--outline btn--sm" disabled={!tied.down} onClick={() => onMove(event.id, 1)}
                        aria-label={`Move ${labelOf(event, 40)} later among events with the same date`}>↓</button>
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        )}
        {unknown.length > 0 && (
          <>
            <h3 className="h5 cw-order__heading">Date unknown</h3>
            <p className="cw-order__intro">These join the board at All dates. They’re never placed at a guessed date.</p>
            <ul className="cw-order">
              {unknown.map(event => (
                <li key={event.id}>
                  <button className="cw-order__event" onClick={() => { onPick(event.id); onClose() }}>
                    <span className="cw-date">Unknown date</span><strong>{event.title}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="cw-actions"><button className="btn" onClick={onClose}>Close</button></div>
      </div>
    </Modal>
  )
}
