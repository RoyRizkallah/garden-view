import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, ApiError, type ResidentRequest } from '../api';
import { shortDate } from '../format';
import PageHeader from '../PageHeader';
import { StatusTag, type TagTone } from '../facade/ui';
import { CHAIRMAN, MANAGER } from '../staffSchedule';
import { IconPhone } from '../../components/Icons';

type RequestType = ResidentRequest['type'];

const TYPES: { value: RequestType; label: string }[] = [
  { value: 'ISSUE', label: 'Report a problem' },
  { value: 'RENOVATION', label: 'Plan a renovation' },
];

const CATEGORIES = ['Plumbing', 'Electrical', 'Kitchen', 'HVAC', 'Structural', 'Appliances', 'Other'];

const STATUS: Record<ResidentRequest['status'], { label: string; tone: TagTone }> = {
  OPEN: { label: 'Received', tone: 'none' },
  IN_PROGRESS: { label: 'In progress', tone: 'part' },
  RESOLVED: { label: 'Resolved', tone: 'paid' },
};

const FILTERS = ['All', 'Received', 'In progress', 'Resolved'] as const;
type Filter = (typeof FILTERS)[number];

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** when a request was sent, to follow the word "Sent": "just now", "3 days ago", "on 5 Nov 2026" */
function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return `on ${shortDate(iso)}`;
}

/**
 * Requests to building management: a problem to fix, or a renovation to talk about. A choice of
 * two, a short form, and below it every request sent with where it stands.
 */
export default function Requests() {
  const [requests, setRequests] = useState<ResidentRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [type, setType] = useState<RequestType>('ISSUE');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [filter, setFilter] = useState<Filter>('All');
  const callPerson = MANAGER ?? CHAIRMAN;

  function load() {
    api
      .get<{ requests: ResidentRequest[] }>('/resident/requests')
      .then((res) => setRequests(res.requests))
      .catch((err) => setError(err.message));
  }

  useEffect(load, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/resident/requests', { type, category, description });
      setCategory('');
      setDescription('');
      setJustSubmitted(true);
      load();
      setTimeout(() => setJustSubmitted(false), 8000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your request.');
    } finally {
      setSubmitting(false);
    }
  }

  const filtered = useMemo(() => {
    const list = requests ?? [];
    if (filter === 'All') return list;
    return list.filter((request) => STATUS[request.status].label === filter);
  }, [requests, filter]);
  // the filter is offered only when it would change the list: requests at more than one stage
  const stages = new Set((requests ?? []).map((request) => request.status)).size;

  return (
    <div className="rs-page">
      <PageHeader title="Report a problem" lede="Tell building management what needs fixing, or about a renovation you are planning." />

      <div className="fc-split is-even">
        <div className="fc-requests-new">
          <section className="fc-card" aria-labelledby="new-request">
            <h2 id="new-request">What is it about?</h2>

            <div className="fc-choice fc-choice-two" role="group" aria-label="Kind of request">
              {TYPES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={type === option.value ? 'is-on' : undefined}
                  aria-pressed={type === option.value}
                  onClick={() => setType(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <form className="fc-form" onSubmit={handleSubmit}>
              <label className="fc-field">
                <span>Which part of your home?</span>
                <select value={category} onChange={(event) => setCategory(event.target.value)} required>
                  <option value="" disabled>
                    Choose one
                  </option>
                  {CATEGORIES.map((option) => (
                    <option key={option} value={option}>
                      {option === 'HVAC' ? 'Heating and air conditioning' : option}
                    </option>
                  ))}
                </select>
              </label>

              <label className="fc-field">
                <span>{type === 'ISSUE' ? 'What is wrong, and where is it?' : 'What are you planning?'}</span>
                <textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} required />
                <span className="fc-hint">
                  {type === 'ISSUE'
                    ? 'For example: the kitchen tap is dripping.'
                    : 'For example: new flooring in the living room, starting in March.'}
                </span>
              </label>

              {error && (
                <p className="fc-alert" role="alert">
                  {error}
                </p>
              )}

              {justSubmitted && (
                <p className="fc-alert is-good" role="status">
                  Request received. Building management will follow up; you can see where it stands below.
                </p>
              )}

              <button type="submit" className="fc-btn" disabled={submitting}>
                {submitting ? 'Sending…' : 'Send to building management'}
              </button>
            </form>
          </section>

          <section className="fc-card" aria-labelledby="urgent-title">
            <h2 id="urgent-title">Is it urgent?</h2>
            <p>For a leak, a power failure or anything unsafe, call building management now instead of waiting for a reply here.</p>
            <a className="fc-btn is-plain fc-card-action" href={tel(callPerson.phone)}>
              <IconPhone size={20} />
              Call the manager
            </a>
          </section>
        </div>

        <section className="fc-split-main" aria-labelledby="your-requests">
          <h2 id="your-requests" className="fc-h2">
            Your requests
          </h2>

          {!requests && !error && <p className="fc-note">Reading your requests…</p>}

          {requests && requests.length === 0 && (
            <div className="fc-empty">
              <h2>No requests yet</h2>
              <p>When you report something, it appears here so you always know where it stands.</p>
            </div>
          )}

          {requests && requests.length > 0 && (
            <>
              {stages > 1 && (
                <div className="fc-choice" role="group" aria-label="Which requests to show">
                  {FILTERS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={filter === option ? 'is-on' : undefined}
                      aria-pressed={filter === option}
                      onClick={() => setFilter(option)}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}

              <ul className="fc-items">
                {filtered.map((request) => (
                  <li key={request.id} className="fc-item">
                    <div className="fc-item-head">
                      <h3>
                        {request.category === 'HVAC' ? 'Heating and air conditioning' : request.category}
                        {request.type === 'RENOVATION' ? ' renovation' : ''}
                      </h3>
                      <StatusTag tone={STATUS[request.status].tone} label={STATUS[request.status].label} />
                    </div>
                    <p>{request.description}</p>
                    <p className="fc-item-when">Sent {timeAgo(request.createdAt)}</p>
                  </li>
                ))}
              </ul>

              {filtered.length === 0 && <p className="fc-note">No requests at this stage.</p>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
