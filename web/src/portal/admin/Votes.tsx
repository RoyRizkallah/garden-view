import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, type AdminVote } from '../api';
import { TOTAL_UNITS } from '../../data/buildingExplorer';
import { percentsOfBuilding, turnoutWords, unweightedWords } from '../voteWords';
import VoteDonut from '../VoteDonut';

const CHOICES = ['YES', 'NO', 'ABSTAIN'] as const;
const CHOICE_LABEL: Record<'YES' | 'NO' | 'ABSTAIN', string> = { YES: 'Yes', NO: 'No', ABSTAIN: 'Abstain' };
const CHOICE_COLOR: Record<'YES' | 'NO' | 'ABSTAIN', string> = {
  YES: 'var(--green)',
  NO: '#c05a44',
  ABSTAIN: 'var(--gold)',
};

export default function AdminVotes() {
  const [votes, setVotes] = useState<AdminVote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function load() {
    api
      .get<{ votes: AdminVote[] }>('/admin/votes')
      .then((res) => setVotes(res.votes))
      .catch((err) => setError(err.message));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    try {
      await api.post('/admin/votes', {
        title: form.get('title'),
        description: form.get('description') || undefined,
        closesAt: form.get('closesAt'),
      });
      (e.target as HTMLFormElement).reset();
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create proposal.');
    } finally {
      setSubmitting(false);
    }
  }

  async function closeVote(id: string) {
    await api.patch(`/admin/votes/${id}/close`);
    load();
  }

  return (
    <div className="portal-page">
      <p className="eyebrow">Votes</p>
      <h1>Manage Building Proposals</h1>
      <p className="portal-page-lede">
        A home’s vote counts for its share of the building, the share in the year’s charges sheet. Results are given as a percentage of the
        whole building, with the number of homes beside it.
      </p>

      <form className="portal-request-panel" onSubmit={handleCreate} style={{ marginBottom: 44 }}>
        <div className="portal-inline-form">
          <div className="form-field">
            <label htmlFor="title">Proposal Title</label>
            <input id="title" name="title" required />
          </div>
          <div className="form-field">
            <label htmlFor="description">Description</label>
            <textarea id="description" name="description" rows={2} />
          </div>
          <div className="form-field">
            <label htmlFor="closesAt">Closes On</label>
            <input id="closesAt" name="closesAt" type="date" required />
          </div>
          {error && <div className="note-card">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create Proposal'}
          </button>
        </div>
      </form>

      <div className="portal-vote-list">
        {votes?.map((v) => {
          // Each answer weighs the shares of the homes that gave it, out of the whole building. Without
          // the shares (the sheet could not be read) the homes themselves are counted, out of all homes.
          const totalShares = v.totalShares;
          const weight = (choice: (typeof CHOICES)[number]) => (totalShares ? (v.shares[choice] ?? 0) : (v.tally[choice] ?? 0));
          const leadChoice = CHOICES.reduce<(typeof CHOICES)[number]>((lead, choice) => (weight(choice) > weight(lead) ? choice : lead), 'YES');
          const leads = weight(leadChoice) > 0;
          const unweighted = unweightedWords(v.unweighted);
          // rounded together, so the three add up to the turnout line
          const percents = totalShares ? percentsOfBuilding(CHOICES.map((choice) => v.shares[choice] ?? 0), totalShares) : null;

          return (
            <div key={v.id} className="portal-vote-card">
              <div className="portal-vote-head">
                <div>
                  <span className={`portal-badge portal-badge-${v.status.toLowerCase()}`}>
                    {v.status}
                  </span>
                  <h3>{v.title}</h3>
                  {v.description && <p>{v.description}</p>}
                </div>
                {v.status === 'OPEN' && (
                  <button className="btn btn-outline btn-sm" onClick={() => closeVote(v.id)}>
                    Close Vote
                  </button>
                )}
              </div>

              <div className="portal-vote-result">
                {/* the ring is the whole building: what has not voted stays empty */}
                <VoteDonut
                  segments={CHOICES.map((choice) => ({ value: weight(choice), color: CHOICE_COLOR[choice] }))}
                  whole={totalShares ?? TOTAL_UNITS}
                  centerLabel={leads ? (percents ? percents[CHOICES.indexOf(leadChoice)] : String(weight(leadChoice))) : '—'}
                  centerSub={leads ? CHOICE_LABEL[leadChoice] : v.totalVotes > 0 ? 'No weight' : 'No votes'}
                />
                <ul className="portal-vote-legend">
                  {CHOICES.map((choice, index) => {
                    const homes = v.tally[choice] ?? 0;
                    return (
                      <li key={choice}>
                        <span className="portal-vote-legend-dot" style={{ background: CHOICE_COLOR[choice] }} />
                        <span className="portal-vote-legend-label">{CHOICE_LABEL[choice]}</span>
                        {/* the weight is the result, so it leads; the homes follow it */}
                        <span className="portal-vote-legend-value">
                          {percents ? percents[index] : null}
                          <em>
                            {homes} {homes === 1 ? 'home' : 'homes'}
                          </em>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <p className="portal-vote-meta">
                Closes {new Date(v.closesAt).toLocaleDateString()} · {turnoutWords(v.totalVotes, TOTAL_UNITS, v.sharesVoted, totalShares)}
              </p>
              {unweighted && <div className="note-card">{unweighted}</div>}
              {!totalShares && <div className="note-card">The homes’ shares could not be read, so these are counts of homes, not weighted results.</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
