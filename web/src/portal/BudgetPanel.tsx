import { useEffect, useState, type CSSProperties } from 'react';
import { api, mediaUrl } from './api';
import { budgetDifference } from './facade/budgetWords';
import { BigRow } from './facade/ui';
import { IconChevronRight, IconWallet } from '../components/Icons';

/** `amount` as approved, `current` this year (with the year's changes) */
type BudgetItem = { label: string; amount: number; current: number; change: number; changeNote?: string; note?: string };
type BudgetPost = {
  no: number;
  title: string;
  kind: 'Variable' | 'Fixed' | 'Other';
  items: BudgetItem[];
  initial: number;
  current: number;
};
type Budget = {
  year: number;
  initial: number;
  current: number;
  variable: number;
  fixed: number;
  other: number;
  changes: { change: number; note: string }[];
  posts: BudgetPost[];
  improvements: { years: string[]; totals: Record<string, number>; items: { label: string; byYear: Record<string, number> }[] };
};

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const percent = (part: number, whole: number) => {
  const value = whole > 0 ? (part / whole) * 100 : 0;
  return `${value > 0 && value < 1 ? value.toFixed(1) : Math.round(value)}%`;
};
const KIND: Record<BudgetPost['kind'], string> = { Variable: 'Variable cost', Fixed: 'Fixed cost', Other: 'Other cost' };

/**
 * The building's budget, the same for every home: this year's figure beside the one first
 * approved and why they differ, then where the money goes, post by post, largest first, each
 * opening onto its lines; then the works planned on the building, year by year. A resident's own
 * share is on the Charges page.
 */
export default function BudgetPanel() {
  const [data, setData] = useState<{ budget: Budget | null; document: { title: string; fileUrl: string } | null } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api
      .get<{ budget: Budget | null; document: { title: string; fileUrl: string } | null }>('/resident/budget')
      .then(setData)
      .catch(() => setError(true));
  }, []);

  if (error) {
    return (
      <p className="fc-alert" role="alert">
        The budget could not be read. Please try again in a moment.
      </p>
    );
  }
  if (!data) return <p className="fc-note">Reading the budget…</p>;

  const { budget, document } = data;
  if (!budget) {
    return (
      <section className="fc-empty">
        <h2>The budget is not published yet</h2>
        <p>When building management publishes this year’s budget, it appears here.</p>
      </section>
    );
  }

  const posts = [...budget.posts].sort((a, b) => b.current - a.current);
  const largest = posts[0]?.current || 1;
  const signed = (value: number) => `${value > 0 ? 'Up' : 'Down'} ${dollars.format(Math.abs(value))} this year`;

  return (
    <div className="fc-split">
      <section className="fc-maincard fc-year" aria-label={`The ${budget.year} budget in figures`}>
        <p className="fc-maincard-label">This year’s budget, {budget.year}</p>
        <p className="fc-maincard-figure">{dollars.format(budget.current)}</p>
        <p className="fc-maincard-note">
          {budgetDifference(
            budget.initial,
            budget.current,
            budget.changes.map((change) => change.note),
          )}
        </p>
        <dl className="fc-year-figures">
          <div>
            <dt>Initial budget</dt>
            <dd>{dollars.format(budget.initial)}</dd>
          </div>
          <div>
            <dt>This year</dt>
            <dd>{dollars.format(budget.current)}</dd>
          </div>
        </dl>
        <p className="fc-year-share">The budget is the same for every home.</p>
      </section>

      <div className="fc-split-main">
        <section aria-labelledby="posts-title">
          <h2 id="posts-title" className="fc-h2">
            Where the money goes
          </h2>
          <p className="fc-note">Largest first. Press a post to see what is in it.</p>
          <ol className="fc-posts">
            {posts.map((post) => (
              <li key={post.no}>
                <details className="fc-post">
                  <summary>
                    <span className="fc-post-name">
                      {post.title}
                      <span>{KIND[post.kind]}</span>
                    </span>
                    <span className="fc-post-amount">
                      <strong>{dollars.format(post.current)}</strong>
                      <span>{percent(post.current, budget.current)} of the budget</span>
                    </span>
                    <span className="fc-post-bar" aria-hidden="true">
                      <span
                        style={
                          {
                            width: `${(post.current / largest) * 100}%`,
                            // the part of the bar that was in the approved budget; the rest is this year's change
                            '--fc-approved': `${post.current > 0 ? (Math.min(post.initial, post.current) / post.current) * 100 : 100}%`,
                          } as CSSProperties
                        }
                      />
                    </span>
                    {post.current !== post.initial && <span className="fc-post-change">{signed(post.current - post.initial)}</span>}
                    <span className="fc-post-go" aria-hidden="true">
                      <IconChevronRight size={22} />
                    </span>
                  </summary>
                  <ul className="fc-post-lines">
                    {post.items.map((entry) => (
                      <li key={entry.label}>
                        <span className="fc-post-line-name">
                          {entry.label}
                          {entry.note && <span>{entry.note}</span>}
                          {entry.changeNote && <span>{entry.changeNote}</span>}
                        </span>
                        <span className="fc-post-line-amount">
                          <strong>{dollars.format(entry.current)}</strong>
                          {entry.current !== entry.amount && <span>was {dollars.format(entry.amount)}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ol>
        </section>

        {budget.improvements.years.length > 0 && (
          <section aria-labelledby="works-title">
            <h2 id="works-title" className="fc-h2">
              Works on the building
            </h2>
            <p className="fc-note">Improvements to the building, planned year by year. Press a year to see its works.</p>
            <ol className="fc-posts">
              {budget.improvements.years.map((year) => {
                const works = budget.improvements.items.filter((work) => work.byYear[year]);
                return (
                  <li key={year}>
                    <details className="fc-post">
                      <summary>
                        <span className="fc-post-name">
                          {year}
                          <span>
                            {works.length} {works.length === 1 ? 'work' : 'works'}
                          </span>
                        </span>
                        <span className="fc-post-amount">
                          <strong>{dollars.format(budget.improvements.totals[year] ?? 0)}</strong>
                        </span>
                        <span className="fc-post-go" aria-hidden="true">
                          <IconChevronRight size={22} />
                        </span>
                      </summary>
                      <ul className="fc-post-lines">
                        {works.map((work) => (
                          <li key={work.label}>
                            <span className="fc-post-line-name">{work.label}</span>
                            <span className="fc-post-line-amount">
                              <strong>{dollars.format(work.byYear[year])}</strong>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </div>

      <div className="fc-split-more">
        <BigRow to="/portal/charges" icon={IconWallet} tone="gold" title="My share of it" note="What your home pays this year" />
        {document && (
          <a className="fc-btn is-plain" href={mediaUrl(document.fileUrl)} target="_blank" rel="noreferrer">
            Open the budget as approved (PDF)
          </a>
        )}
      </div>
    </div>
  );
}
