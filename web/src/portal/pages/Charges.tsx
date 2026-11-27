import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type HomeCharges, type LineStatus, type Statement } from '../api';
import PageHeader from '../PageHeader';
import { IconArrowRight, IconCheck, IconDocument, IconWallet } from '../../components/Icons';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const money = (value: number) => dollars.format(Math.round(value));
const day = (iso: string, withYear = false) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });

const STATUS: Record<LineStatus, { label: string; tone: string }> = {
  PAID: { label: 'Paid', tone: 'is-paid' },
  PART: { label: 'Part paid', tone: 'is-part' },
  DUE: { label: 'Not paid', tone: 'is-due' },
  NOT_RECORDED: { label: 'Not recorded yet', tone: 'is-none' },
};

/**
 * My charges, as a statement: what the home owes for the year, what it has paid and what is left,
 * line by line (the two installments and any additional charge), then the payments received.
 * Amounts come from management's sheets; payments are recorded by management when received.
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
    <div className="rs-page">
      <PageHeader
        kicker="My charges"
        title="Charges & payments"
        lede="What your home owes for the year, what you have paid, and what is left to pay."
      />

      {error && (
        <div className="rs-note">
          <IconDocument size={15} />
          <span>{error}</span>
        </div>
      )}

      {data === undefined && !error && (
        <div className="rs-note">
          <IconDocument size={15} />
          <span>Reading your statement…</span>
        </div>
      )}

      {data && (!charges || !statement) && (
        <div className="rs-empty">
          <span className="rs-empty-icon">
            <IconWallet size={20} />
          </span>
          <h2>Your charges are not published yet</h2>
          <p>When building management sets this year’s charges for your home, they appear here.</p>
        </div>
      )}

      {charges && statement && (
        <>
          {/* the year in three figures */}
          <section className="ch-summary" aria-label={`Your ${statement.year} in figures`}>
            <div className="ch-figure">
              <span className="ch-figure-label">Total for {statement.year}</span>
              <strong>{money(statement.due)}</strong>
              <span className="ch-figure-note">Your share of the building: {charges.sharePerThousand} / 1000</span>
            </div>
            <div className="ch-figure is-paid">
              <span className="ch-figure-label">You have paid</span>
              <strong>{statement.recorded ? money(statement.paid) : '—'}</strong>
              <span className="ch-figure-note">{statement.recorded ? `${paidShare}% of the year` : 'Not recorded yet'}</span>
            </div>
            <div className={`ch-figure ${statement.recorded && statement.balance <= 0 ? 'is-paid' : 'is-left'}`}>
              <span className="ch-figure-label">Left to pay</span>
              <strong>{statement.recorded ? money(statement.balance) : '—'}</strong>
              <span className="ch-figure-note">
                {!statement.recorded ? 'Not recorded yet' : statement.balance <= 0 ? 'Nothing left to pay' : 'For the rest of the year'}
              </span>
            </div>
            {statement.recorded && (
              <div className="ch-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={paidShare} aria-label="Paid so far">
                <span style={{ width: `${paidShare}%` }} />
              </div>
            )}
          </section>

          {!statement.recorded && (
            <div className="rs-note ch-not-recorded">
              <IconDocument size={15} />
              <span>
                Building management has not started recording payments on the portal yet, so this page cannot show what
                you have paid. Your statement fills in as payments are recorded.
              </span>
            </div>
          )}

          {/* line by line */}
          <section className="rs-card ch-statement" aria-labelledby="statement-title">
            <h2 id="statement-title">Your {statement.year} statement</h2>
            <div className="ch-table" role="table" aria-labelledby="statement-title">
              <div className="ch-row is-head" role="row">
                <span role="columnheader">Charge</span>
                <span role="columnheader" className="is-num">Amount</span>
                <span role="columnheader" className="is-num">Paid</span>
                <span role="columnheader" className="is-num">Left to pay</span>
                <span role="columnheader">Status</span>
              </div>
              {statement.lines.map((line) => (
                <div key={line.id} className="ch-row" role="row">
                  <span role="cell" className="ch-what">
                    <strong>{line.label}</strong>
                    <span>
                      {line.from && line.to ? `${day(line.from)} – ${day(line.to, true)}` : line.note}
                    </span>
                  </span>
                  <span role="cell" className="is-num" data-label="Amount">
                    {money(line.amount)}
                  </span>
                  <span role="cell" className="is-num" data-label="Paid">
                    {statement.recorded ? money(line.paid) : '—'}
                  </span>
                  <span role="cell" className="is-num is-strong" data-label="Left to pay">
                    {statement.recorded ? money(line.balance) : '—'}
                  </span>
                  <span role="cell">
                    <span className={`ch-status ${STATUS[line.status].tone}`}>
                      {line.status === 'PAID' && <IconCheck size={12} />} {STATUS[line.status].label}
                    </span>
                  </span>
                </div>
              ))}
              <div className="ch-row is-total" role="row">
                <span role="cell" className="ch-what">
                  <strong>Total {statement.year}</strong>
                </span>
                <span role="cell" className="is-num" data-label="Amount">
                  {money(statement.due)}
                </span>
                <span role="cell" className="is-num" data-label="Paid">
                  {statement.recorded ? money(statement.paid) : '—'}
                </span>
                <span role="cell" className="is-num is-strong" data-label="Left to pay">
                  {statement.recorded ? money(statement.balance) : '—'}
                </span>
                <span role="cell" />
              </div>
            </div>
          </section>

          {/* the money received */}
          <section className="rs-card ch-payments" aria-labelledby="payments-title">
            <h2 id="payments-title">Payments received</h2>
            {statement.payments.length === 0 ? (
              <p className="ch-empty">No payments recorded yet.</p>
            ) : (
              <ul>
                {statement.payments.map((payment) => (
                  <li key={payment.id}>
                    <span className="ch-pay-date">{day(payment.paidOn, true)}</span>
                    <span className="ch-pay-what">
                      {payment.lineLabel}
                      {payment.method && <em>{payment.method}</em>}
                    </span>
                    <strong>{money(payment.amount)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="ch-foot">
            <div className="rs-card ch-how">
              <h2>How to pay</h2>
              <p>
                Arrange a bank transfer or hand your payment to building management; it appears here once received. For a
                question about your charges, call the manager’s office.
              </p>
            </div>
            <Link to="/portal/budget" className="ch-budget-link">
              <span>
                <strong>What your charges pay for</strong>
                <span>The building’s {statement.year} budget, post by post</span>
              </span>
              <IconArrowRight size={16} />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
