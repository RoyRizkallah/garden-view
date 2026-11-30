import { useEffect, useMemo, useState } from 'react';
import { api, ApiError, type VoteSummary, type VoteChoice } from '../api';
import { TOTAL_UNITS } from '../../data/buildingExplorer';
import { closesIn } from '../format';
import { homesWords, percentOfBuilding, percentsOfBuilding, turnoutWords, unweightedWords, weightWords } from '../voteWords';
import PageHeader from '../PageHeader';
import { MainCard, StatusTag } from '../facade/ui';
import { IconCheck } from '../../components/Icons';

const CHOICES: VoteChoice[] = ['YES', 'NO', 'ABSTAIN'];
const CHOICE_LABEL: Record<VoteChoice, string> = { YES: 'Yes', NO: 'No', ABSTAIN: 'Abstain' };

const FILTERS = ['All', 'Open', 'Closed'] as const;
type Filter = (typeof FILTERS)[number];

/** puts the keyboard on an element as it appears (a stable function, so it runs once, when the element mounts) */
const focusOnAppear = (element: HTMLElement | null) => element?.focus();

const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Voting: the decisions put to the owners. Each open proposal is a card with the question, when
 * voting closes, and three worded buttons; a choice is confirmed before it is sent, because a
 * vote is final. A home's vote weighs its share of the building (the share on its charges), so
 * each answer is given as a percentage of the whole building, with the number of homes beside it.
 * No verdict is given: the majority a decision needs is not the portal's to say.
 */
export default function Voting() {
  const [votes, setVotes] = useState<VoteSummary[] | null>(null);
  /** this home's share of the building, per thousand; null when it is not known */
  const [myShare, setMyShare] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [castingId, setCastingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('All');
  /** the choice made on a proposal and not yet sent */
  const [chosen, setChosen] = useState<{ voteId: string; choice: VoteChoice } | null>(null);
  // Each step replaces the buttons just pressed, so the keyboard is carried to what took their
  // place: back to the choices after "Choose again", and to the result once a vote is sent.
  const [rechoosing, setRechoosing] = useState<string | null>(null);
  const [justCast, setJustCast] = useState<string | null>(null);

  function load() {
    api
      .get<{ votes: VoteSummary[]; myShare: number | null }>('/resident/votes')
      .then((res) => {
        setVotes(res.votes);
        setMyShare(res.myShare);
      })
      .catch((err) => setError(err.message));
  }

  useEffect(load, []);

  async function castVote(voteId: string, choice: VoteChoice) {
    setCastingId(voteId);
    setError(null);
    try {
      await api.post(`/resident/votes/${voteId}`, { choice });
      setChosen(null);
      setJustCast(voteId);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your vote.');
    } finally {
      setCastingId(null);
    }
  }

  const awaitingCount = useMemo(() => votes?.filter((vote) => vote.status === 'OPEN' && !vote.myChoice).length ?? 0, [votes]);
  const openCount = votes?.filter((vote) => vote.status === 'OPEN').length ?? 0;
  const closedCount = (votes?.length ?? 0) - openCount;

  const filtered = useMemo(() => {
    const list = votes ?? [];
    if (filter === 'All') return list;
    return list.filter((vote) => vote.status === filter.toUpperCase());
  }, [votes, filter]);

  return (
    <div className="rs-page">
      <PageHeader title="Voting" lede="Decisions the owners are asked to make." />

      {error && (
        <p className="fc-alert" role="alert">
          {error}
        </p>
      )}

      {!votes && !error && <p className="fc-note">Reading the proposals…</p>}

      {votes && votes.length === 0 && (
        <section className="fc-empty">
          <h2>No proposals yet</h2>
          <p>When building management puts a decision to the owners, it appears here, and you can follow the results as they come in.</p>
        </section>
      )}

      {votes && votes.length > 0 && (
        <div className="fc-split">
          <MainCard
            label={awaitingCount > 0 ? 'Waiting for your vote' : 'Your votes'}
            figure={
              awaitingCount > 0 ? (
                <span className="fc-maincard-words">{awaitingCount === 1 ? 'One proposal' : `${awaitingCount} proposals`}</span>
              ) : (
                <span className="fc-maincard-words">Nothing to vote on</span>
              )
            }
            note={
              awaitingCount > 0
                ? 'Your home has not voted on these yet.'
                : openCount > 0
                  ? 'Your home has voted on every open proposal.'
                  : 'No proposal is open for voting right now.'
            }
          />

          <div className="fc-split-main">
            {/* the choice of which to show is offered only when there are both open and closed proposals */}
            {openCount > 0 && closedCount > 0 && (
              <div className="fc-choice" role="group" aria-label="Which proposals to show">
                {FILTERS.map((option) => (
                  <button key={option} type="button" className={filter === option ? 'is-on' : undefined} aria-pressed={filter === option} onClick={() => setFilter(option)}>
                    {option}
                  </button>
                ))}
              </div>
            )}

            <div className="fc-votes">
              {filtered.map((vote) => {
                const open = vote.status === 'OPEN';
                const awaiting = open && !vote.myChoice;
                const weight = weightWords(myShare, vote.totalShares);
                // rounded together, so the three add up to the turnout line
                const percents = vote.totalShares ? percentsOfBuilding(CHOICES.map((choice) => vote.shares[choice] ?? 0), vote.totalShares) : null;
                const pending = chosen?.voteId === vote.id ? chosen.choice : null;
                const sending = castingId === vote.id;

                return (
                  <article key={vote.id} className="fc-work">
                    <header className="fc-project-head">
                      <h3>{vote.title}</h3>
                      <StatusTag tone={open ? 'part' : 'none'} label={open ? 'Open' : 'Closed'} />
                    </header>
                    {vote.description && <p className="fc-work-summary">{vote.description}</p>}
                    <p className="fc-vote-when">
                      {open ? `${closesIn(vote.closesAt)}, on ${longDate(vote.closesAt)}.` : `Voting closed on ${longDate(vote.closesAt)}.`}
                    </p>

                    <div className="fc-vote-yours" aria-live="polite">
                      {awaiting && !pending && (
                        <>
                          <p className="fc-vote-ask">What does your home vote?</p>
                          <div className="fc-vote-choices">
                            {CHOICES.map((choice, index) => (
                              <button
                                key={choice}
                                type="button"
                                className={`fc-btn is-${choice.toLowerCase()}`}
                                ref={rechoosing === vote.id && index === 0 ? focusOnAppear : undefined}
                                onClick={() => {
                                  setRechoosing(null);
                                  setChosen({ voteId: vote.id, choice });
                                }}
                              >
                                {CHOICE_LABEL[choice]}
                              </button>
                            ))}
                          </div>
                          <p className="fc-hint">
                            {weight ?? 'Your home votes once on each proposal.'} You will be asked to confirm before it is sent.
                          </p>
                        </>
                      )}

                      {awaiting && pending && (
                        <>
                          <p className="fc-vote-ask">
                            You chose <strong>{CHOICE_LABEL[pending]}</strong>. A vote cannot be changed once it is sent.
                          </p>
                          <div className="fc-vote-confirm">
                            <button type="button" className="fc-btn" ref={focusOnAppear} disabled={sending} onClick={() => castVote(vote.id, pending)}>
                              {sending ? 'Sending…' : `Send my vote: ${CHOICE_LABEL[pending]}`}
                            </button>
                            <button
                              type="button"
                              className="fc-btn is-plain"
                              disabled={sending}
                              onClick={() => {
                                setRechoosing(vote.id);
                                setChosen(null);
                              }}
                            >
                              Choose again
                            </button>
                          </div>
                        </>
                      )}

                      {!awaiting && vote.myChoice && (
                        <p className="fc-vote-cast" tabIndex={-1} ref={justCast === vote.id ? focusOnAppear : undefined}>
                          <IconCheck size={22} />
                          <span>
                            Your home voted <strong>{CHOICE_LABEL[vote.myChoice]}</strong>
                            {myShare !== null && vote.totalShares ? `, with ${percentOfBuilding(myShare, vote.totalShares)} of the building` : ''}.
                          </span>
                        </p>
                      )}

                      {!awaiting && !vote.myChoice && <p className="fc-vote-cast is-closed">Voting has closed. Your home did not vote.</p>}
                    </div>

                    <p className="fc-steps-title">{turnoutWords(vote.totalVotes, TOTAL_UNITS, vote.sharesVoted, vote.totalShares)}</p>
                    <div className="fc-tallies">
                      {CHOICES.map((choice, index) => {
                        const homes = vote.tally[choice] ?? 0;
                        const shares = vote.shares[choice] ?? 0;
                        // the bar is the answer's part of the whole building; of all the homes when the shares are not known
                        const part = vote.totalShares ? shares / vote.totalShares : homes / TOTAL_UNITS;
                        return (
                          <div key={choice} className="fc-tally">
                            <span className="fc-tally-label">{CHOICE_LABEL[choice]}</span>
                            {percents ? <strong className="fc-tally-percent">{percents[index]}</strong> : null}
                            <span className="fc-tally-bar" aria-hidden="true">
                              <span className={`is-${choice.toLowerCase()}`} style={{ width: `${part * 100}%` }} />
                            </span>
                            <span className="fc-tally-value">{homesWords(homes)}</span>
                          </div>
                        );
                      })}
                    </div>
                    {vote.totalShares ? (
                      <p className="fc-hint">
                        Percentages are of the whole building: a home’s vote counts for its share. {unweightedWords(vote.unweighted)}
                      </p>
                    ) : null}
                  </article>
                );
              })}

              {filtered.length === 0 && <p className="fc-note">No proposals to show here.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
