import PeopleHeader from '../PeopleHeader';
import ScheduleBoard from '../ScheduleBoard';
import { initials } from '../names';
import { StatusTag } from '../facade/ui';
import { clockLabel, isOnDuty, useBeirutNow, type Bar, type BoardRow } from '../shifts';
import { BOARD_SECTIONS, BOARD_START, onDutyNow } from '../staffSchedule';
import { IconPhone } from '../../components/Icons';

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** a row's shifts in the order of the day, each once (the board draws a shift that crosses its start in two pieces) */
function shiftsOf(row: BoardRow): Bar[] {
  const seen = new Set<string>();
  return row.lanes
    .flat()
    .sort((a, b) => a.from - b.from)
    .filter((bar) => {
      const key = `${bar.hours}|${bar.names.join('|')}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * Our People, Schedule: who is working right now (each with where they are, until when, and a
 * Call button when there is a number), then the day's shifts: a board across the day where there
 * is room, the same shifts as a list on a phone.
 */
export default function PeopleSchedule() {
  const now = useBeirutNow();
  const working = onDutyNow(now);

  return (
    <div className="rs-page">
      <PeopleHeader title="Who is on duty" lede="Who is working right now, and the shifts of the day." />

      <section aria-labelledby="now-title">
        <h2 id="now-title" className="fc-h2 is-first">
          On duty now, at {clockLabel(now)}
        </h2>
        {working.length === 0 ? (
          <p className="fc-note">No one is on duty right now.</p>
        ) : (
          <ul className="fc-people is-columns">
            {working.map((person) => (
              <li key={`${person.name}-${person.where}`} className="fc-person">
                <span className="fc-person-face" aria-hidden="true">
                  {person.photo ? <img src={person.photo} alt="" width={128} height={128} loading="lazy" /> : initials(person.name)}
                </span>
                <span className="fc-person-text">
                  <strong>{person.name}</strong>
                  <span>{person.where}</span>
                  <span>Until {person.until}</span>
                </span>
                {person.phone && (
                  <a className="fc-call" href={tel(person.phone)} aria-label={`Call ${person.name}`}>
                    <IconPhone size={20} />
                    Call
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="day-title">
        <h2 id="day-title" className="fc-h2">
          The day, shift by shift
        </h2>

        <div className="fc-day-board">
          <ScheduleBoard sections={BOARD_SECTIONS} startsAt={BOARD_START} now={now} />
        </div>

        <div className="fc-day-list">
          {BOARD_SECTIONS.map((section) => (
            <section key={section.title} className="fc-card fc-shift-group" aria-label={section.title}>
              <h3>{section.title}</h3>
              {section.rows.map((row) => (
                <div key={row.label || section.title} className="fc-shift-post">
                  {row.label && <h4>{row.label}</h4>}
                  <ul>
                    {shiftsOf(row).map((bar) => (
                      <li key={`${bar.hours}-${bar.names.join('-')}`}>
                        <span className="fc-shift-names">{bar.names.join(', ')}</span>
                        <span className="fc-shift-hours">{bar.hours.replace(' · ', ', ')}</span>
                        {isOnDuty(bar.hours, now) && <StatusTag tone="paid" label="On duty now" />}
                      </li>
                    ))}
                  </ul>
                  {row.note && <p className="fc-hint">{row.note.replace(' · ', ', ')}</p>}
                </div>
              ))}
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
