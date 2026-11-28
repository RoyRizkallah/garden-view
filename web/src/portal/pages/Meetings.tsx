import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { IconChevronRight, IconWhatsapp } from '../../components/Icons';
import { api, type ResidentMeeting } from '../api';
import { useAuth } from '../AuthContext';
import { ANTHONY_WHATSAPP } from '../people';
import PageHeader from '../PageHeader';
import { StatusTag } from '../facade/ui';

const SLOTS = ['09:00', '10:00', '11:00', '14:00', '15:00'];
const BEIRUT = 'Asia/Beirut';

/** a meeting's day and time as Beirut has them, in words */
function beirutParts(iso: string) {
  const date = new Date(iso);
  return {
    day: date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: BEIRUT }),
    dayWithYear: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: BEIRUT }),
    time: date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: BEIRUT }),
  };
}

function upcomingWeekdays(count = 12) {
  const days: { value: string; label: string }[] = [];
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  while (days.length < count) {
    cursor.setDate(cursor.getDate() + 1);
    const weekday = cursor.getDay();
    if (weekday === 0 || weekday === 6) continue;
    const value = cursor.toISOString().slice(0, 10);
    const label = cursor.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    days.push({ value, label });
  }
  return days;
}

function slotEnd(slot: string) {
  const [hour, minute] = slot.split(':').map(Number);
  const end = new Date(2000, 0, 1, hour, minute + 30);
  return end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

/** what a meeting will cover, or covered: its agenda in order */
function Agenda({ meeting }: { meeting: ResidentMeeting }) {
  if (meeting.agenda.length === 0) return null;
  return (
    <ol className="fc-agenda">
      {meeting.agenda.map((item) => (
        <li key={item.id}>
          <strong>{item.title}</strong>
          {item.detail && <span>{item.detail}</span>}
        </li>
      ))}
    </ol>
  );
}

/**
 * Meetings: the next meeting of the building first (when, where, what is on its agenda), then
 * the others as rows that open, then a short form to ask the chairman for half an hour, which
 * is sent to him on WhatsApp.
 */
export default function Meetings() {
  const [meetings, setMeetings] = useState<ResidentMeeting[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ meetings: ResidentMeeting[] }>('/resident/meetings')
      .then((res) => setMeetings(res.meetings))
      .catch((err) => setError(err.message));
  }, []);

  const upcoming = (meetings ?? []).filter((meeting) => meeting.status === 'SCHEDULED').sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming.find((meeting) => new Date(meeting.startsAt).getTime() >= Date.now()) ?? null;
  const others = [
    ...upcoming.filter((meeting) => meeting !== next),
    ...(meetings ?? []).filter((meeting) => meeting.status === 'HELD').sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
  ];
  const nextWhen = next ? beirutParts(next.startsAt) : null;

  /** brings the request form into view (it is further down the page on a phone) and puts the keyboard on its heading */
  function showForm() {
    document.getElementById('ask')?.scrollIntoView({ block: 'start', behavior: 'instant' });
    document.getElementById('ask-title')?.focus({ preventScroll: true });
  }

  return (
    <div className="rs-page">
      <PageHeader
        title="Meetings"
        lede="The building’s meetings and what is on their agenda. Times are Beirut time."
        actions={
          <button type="button" className="fc-pill" onClick={showForm}>
            Ask for a meeting
          </button>
        }
      />

      {error && (
        <p className="fc-alert" role="alert">
          {error}
        </p>
      )}

      <div className="fc-split is-even">
        <div>
          {!meetings && !error && <p className="fc-note">Reading the meetings…</p>}

          {meetings && next && nextWhen && (
            <section className="fc-maincard" aria-labelledby="next-title">
              <p className="fc-maincard-label" id="next-title">
                Next meeting
              </p>
              <p className="fc-maincard-figure">
                <span className="fc-maincard-words">{nextWhen.day}</span>
              </p>
              <p className="fc-maincard-note">
                {next.title}. At {nextWhen.time}
                {next.location ? `, ${next.location}` : ''}.
              </p>
              {next.summary && <p className="fc-maincard-note">{next.summary}</p>}
              {next.agenda.length > 0 && (
                <>
                  <p className="fc-maincard-label fc-agenda-label">On the agenda</p>
                  <Agenda meeting={next} />
                </>
              )}
            </section>
          )}

          {meetings && !next && (
            <section className="fc-empty">
              <h2>No meeting is planned yet</h2>
              <p>When building management sets the next meeting, its date and agenda appear here.</p>
            </section>
          )}

          {others.length > 0 && (
            <section aria-labelledby="others-title">
              <h2 id="others-title" className="fc-h2">
                Other meetings
              </h2>
              <p className="fc-note">Press a meeting to see its agenda and notes.</p>
              <ol className="fc-posts">
                {others.map((meeting) => {
                  const when = beirutParts(meeting.startsAt);
                  return (
                    <li key={meeting.id}>
                      <details className="fc-post">
                        <summary>
                          <span className="fc-post-name">
                            {meeting.title}
                            <span>
                              {when.dayWithYear}, at {when.time}
                              {meeting.location ? `, ${meeting.location}` : ''}
                            </span>
                          </span>
                          <span className="fc-post-amount">
                            <StatusTag tone={meeting.status === 'HELD' ? 'paid' : 'part'} label={meeting.status === 'HELD' ? 'Held' : 'Planned'} />
                          </span>
                          <span className="fc-post-go" aria-hidden="true">
                            <IconChevronRight size={22} />
                          </span>
                        </summary>
                        <div className="fc-meeting-detail">
                          {meeting.summary && <p>{meeting.summary}</p>}
                          <Agenda meeting={meeting} />
                          {meeting.status === 'HELD' && meeting.notes && (
                            <>
                              <h3>Notes of the meeting</h3>
                              <p className="fc-meeting-notes">{meeting.notes}</p>
                            </>
                          )}
                          {!meeting.summary && meeting.agenda.length === 0 && !meeting.notes && <p>No agenda was published for this meeting.</p>}
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </div>

        <div className="fc-split-main">
          <AskForMeeting />
        </div>
      </div>
    </div>
  );
}

/** Half an hour with the chairman: a day, a time and a subject, sent to him as a WhatsApp message. */
function AskForMeeting() {
  const { account } = useAuth();
  const days = useMemo(upcomingWeekdays, []);
  const [date, setDate] = useState(days[0]?.value ?? '');
  const [slot, setSlot] = useState('10:00');
  const [topic, setTopic] = useState('');
  const [details, setDetails] = useState('');
  const [visibility, setVisibility] = useState<'shared' | 'private'>('private');
  const [opened, setOpened] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const day = days.find((item) => item.value === date);
    const home = account?.unit ? `Block ${account.unit.block}, ${account.unit.number}` : 'Garden View';
    const lines = [
      'Garden View — meeting request',
      '',
      `From: ${account?.name ?? 'A resident'}`,
      `Home: ${home}`,
      '',
      `Date: ${day?.label ?? date}`,
      `Time: ${slot}–${slotEnd(slot)} (30 minutes, Beirut time)`,
      `Topic: ${topic.trim()}`,
      details.trim() ? `Details: ${details.trim()}` : 'Details: —',
      visibility === 'private'
        ? 'Agenda: Private. Please keep this off the shared agenda.'
        : 'Agenda: Shared. Happy for the subject to appear on the building agenda.',
    ];
    window.open(`https://wa.me/${ANTHONY_WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
    setOpened(true);
  }

  return (
    <section className="fc-card" id="ask" aria-labelledby="ask-title">
      <h2 id="ask-title" tabIndex={-1}>
        Ask for a meeting with the chairman
      </h2>
      <p>Half an hour with Anthony Aour, on a weekday. Your request is sent to him on WhatsApp and he confirms the time.</p>

      <form className="fc-form" onSubmit={submit}>
        <label className="fc-field">
          <span>Which day?</span>
          <select value={date} onChange={(event) => setDate(event.target.value)}>
            {days.map((day) => (
              <option key={day.value} value={day.value}>
                {day.label}
              </option>
            ))}
          </select>
        </label>

        <div className="fc-field">
          <span id="slot-label">At what time?</span>
          <div className="fc-choice" role="group" aria-labelledby="slot-label">
            {SLOTS.map((item) => (
              <button key={item} type="button" className={item === slot ? 'is-on' : undefined} aria-pressed={item === slot} onClick={() => setSlot(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>

        <label className="fc-field">
          <span>What is it about?</span>
          <input required value={topic} onChange={(event) => setTopic(event.target.value)} />
        </label>

        <label className="fc-field">
          <span>Anything he should know beforehand? (You can leave this empty.)</span>
          <textarea rows={3} value={details} onChange={(event) => setDetails(event.target.value)} />
        </label>

        <div className="fc-field">
          <span id="agenda-label">Should the subject be on the building’s agenda?</span>
          <div className="fc-choice fc-choice-two" role="group" aria-labelledby="agenda-label">
            <button type="button" className={visibility === 'private' ? 'is-on' : undefined} aria-pressed={visibility === 'private'} onClick={() => setVisibility('private')}>
              No, keep it private
            </button>
            <button type="button" className={visibility === 'shared' ? 'is-on' : undefined} aria-pressed={visibility === 'shared'} onClick={() => setVisibility('shared')}>
              Yes, share it
            </button>
          </div>
          <span className="fc-hint">
            {visibility === 'private'
              ? 'A private subject goes only to Anthony. It is not added to the building’s agenda.'
              : 'You are asking for the subject to be listed on the shared agenda. Anthony confirms that.'}
          </span>
        </div>

        {opened && (
          <p className="fc-alert is-good" role="status">
            WhatsApp has opened with your request written. Press send there to deliver it.
          </p>
        )}

        <button type="submit" className="fc-btn">
          <IconWhatsapp size={22} />
          Send on WhatsApp
        </button>
      </form>
    </section>
  );
}
