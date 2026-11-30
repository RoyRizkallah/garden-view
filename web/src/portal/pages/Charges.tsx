import { useEffect, useState } from 'react';
import { api, type HomeCharges, type LineStatus, type Statement } from '../api';
import PageHeader from '../PageHeader';
import { BigRow, StatusTag, type TagTone } from '../facade/ui';
import { IconPieChart } from '../../components/Icons';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const money = (value: number) => dollars.format(Math.round(value));
const day = (iso: string, withYear = false) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });

/** where a charge stands, once a payment is recorded for the home; before that it carries no tag */
const STATUS: Record<Exclude<LineStatus, 'NOT_RECORDED'>, { label: string; tone: TagTone }> = {
  PAID: { label: 'Paid', tone: 'paid' },
  PART: { label: 'Part paid', tone: 'part' },
  DUE: { label: 'Not paid', tone: 'due' },
};

/**
 * My charges, as a statement: what the home owes for the year, what it has paid and what is left,
 * charge by charge (the two installments and any additional charge), then the payments received.
 * Amounts come from management's sheets; payments are recorded by management when received.
 * Until management records a payment for the home, nothing of its is shown as paid or unpaid.
 */
export default function Charges() {
  const [data, setData] = useState<{ charges: HomeCharges | null; statement: Statement | null } | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ charges: HomeCharges | null; statement: Statement | null }>('/resident/installments')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const charges = data?.charges;
  const statement = data?.statement;
  const paidShare = statement && statement.due > 0 ? Math.min(100, Math.round((statement.paid / statement.due) * 100)) : 0;

  return (
    <div className="rs-page fc-charges">
      <PageHeader title="My charges" lede="What your home owes this year, what you have paid, and what is left to pay." />

      {error && (
        <p className="fc-alert" role="alert">
          {error}
        </p>
      )}

      {data === undefined && !error && <p className="fc-note">Reading your statement…</p>}

      {data && (!charges || !statement) && (
        <section className="fc-empty">
          <h2>Your charges are not published yet</h2>
          <p>When building management sets this year’s charges for your home, they appear here.</p>
        </section>
      )}

      {charges && statement && (
        <div className="fc-split">
          {/* the year in three figures: the one that matters large, the other two beside it */}
          <section className="fc-maincard fc-year" aria-label={`Your ${statement.year} in figures`}>
            {statement.recorded ? (
              <>
                <p className="fc-maincard-label">Left to pay</p>
                <p className="fc-maincard-figure">{money(statement.balance)}</p>
                <div
                  className="fc-progress"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={paidShare}
                  aria-label="Paid so far"
                >
                  <span style={{ width: `${paidShare}%` }} />
                </div>
                <p className="fc-maincard-note">
                  {statement.balance <= 0
                    ? `Nothing left to pay for ${statement.year}. Thank you.`
                    : `You have paid ${paidShare}% of the year.`}
                </p>
                <dl className="fc-year-figures">
                  <div>
                    <dt>Total for {statement.year}</dt>
                    <dd>{money(statement.due)}</dd>
                  </div>
                  <div>
                    <dt>You have paid</dt>
                    <dd>{money(statement.paid)}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <>
                <p className="fc-maincard-label">Total for {statement.year}</p>
                <p className="fc-maincard-figure">{money(statement.due)}</p>
                <p className="fc-maincard-note">
                  No payment is recorded for your home yet. If you have paid, it appears here once building management records it.
                </p>
              </>
            )}
            <p className="fc-year-share">Your share of the building: {charges.sharePerThousand} of 1,000</p>
          </section>

          <div className="fc-split-main">
            <section aria-labelledby="statement-title">
              <h2 id="statement-title" className="fc-h2">
                Your {statement.year} statement
              </h2>
              <div className="fc-lines">
                {statement.lines.map((line) => (
                  <article key={line.id} className="fc-line">
                    <div className="fc-line-name">
                      <h3>{line.label}</h3>
                      <p>{line.from && line.to ? `${day(line.from)} to ${day(line.to, true)}` : line.note}</p>
                    </div>
                    {line.status !== 'NOT_RECORDED' && <StatusTag tone={STATUS[line.status].tone} label={STATUS[line.status].label} />}
                    <dl className="fc-line-figures">
                      <div>
                        <dt>Amount</dt>
                        <dd>{money(line.amount)}</dd>
                      </div>
                      {statement.recorded && (
                        <>
                          <div>
                            <dt>Paid</dt>
                            <dd>{money(line.paid)}</dd>
                          </div>
                          <div className="is-left">
                            <dt>Left to pay</dt>
                            <dd>{money(line.balance)}</dd>
                          </div>
                        </>
                      )}
                    </dl>
                  </article>
                ))}
                <article className="fc-line is-total">
                  <div className="fc-line-name">
                    <h3>Total {statement.year}</h3>
                  </div>
                  <dl className="fc-line-figures">
                    <div>
                      <dt>Amount</dt>
                      <dd>{money(statement.due)}</dd>
                    </div>
                    {statement.recorded && (
                      <>
                        <div>
                          <dt>Paid</dt>
                          <dd>{money(statement.paid)}</dd>
                        </div>
                        <div className="is-left">
                          <dt>Left to pay</dt>
                          <dd>{money(statement.balance)}</dd>
                        </div>
                      </>
                    )}
                  </dl>
                </article>
              </div>
            </section>

            <section aria-labelledby="payments-title">
              <h2 id="payments-title" className="fc-h2">
                Payments received
              </h2>
              {statement.payments.length === 0 ? (
                <p className="fc-note">No payments recorded yet.</p>
              ) : (
                <ul className="fc-payments">
                  {statement.payments.map((payment) => (
                    <li key={payment.id}>
                      <span className="fc-payment-what">
                        <strong>{money(payment.amount)}</strong>
                        <span>
                          {payment.lineLabel}
                          {payment.method ? `, ${payment.method.toLowerCase()}` : ''}
                        </span>
                      </span>
                      <span className="fc-payment-date">{day(payment.paidOn, true)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="fc-split-more">
            <section className="fc-card" aria-labelledby="how-title">
              <h2 id="how-title">How to pay</h2>
              <p>
                Arrange a bank transfer or hand your payment to building management; it appears here once received. For a
                question about your charges, call the manager’s office.
              </p>
            </section>

            <BigRow
              to="/portal/budget"
              icon={IconPieChart}
              tone="green"
              title="What your charges pay for"
              note={`The building’s ${statement.year} budget, post by post`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
