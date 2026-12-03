import { useEffect, useState } from 'react';
import { api, type LineStatus, type ResidentCharges, type Statement } from '../api';
import PageHeader from '../PageHeader';
import BankDetails from '../facade/BankDetails';
import { chargedFor, dueMadeOf, paidPercent } from '../facade/chargesCard';
import { BigRow, StatusTag, type TagTone } from '../facade/ui';
import { IconClock, IconPieChart } from '../../components/Icons';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const money = (value: number) => dollars.format(Math.round(value));
const longDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const day = (iso: string, withYear = false) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });

/** where a charge stands, once what the home has paid is known; before that it carries no tag */
const STATUS: Record<Exclude<LineStatus, 'NOT_RECORDED'>, { label: string; tone: TagTone }> = {
  PAID: { label: 'Paid', tone: 'paid' },
  PART: { label: 'Part paid', tone: 'part' },
  DUE: { label: 'Not paid', tone: 'due' },
};

/** how much of the year the home has paid: a bar, and the two figures */
function PaidOfYear({ statement }: { statement: Statement }) {
  const share = paidPercent(statement);
  return (
    <div className="fc-paid">
      <div className="fc-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share} aria-label="Paid so far">
        <span style={{ width: `${share}%` }} />
      </div>
      <p className="fc-maincard-note">
        {statement.balance <= 0
          ? `You have paid all your ${chargedFor(statement)}. Thank you.`
          : `You have paid ${share}% of your ${chargedFor(statement)}.`}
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
    </div>
  );
}

/**
 * My charges: what the home still has to pay (its balance, which management publishes every week)
 * and what it has paid of the year, then the year's statement, charge by charge (the two
 * installments and any additional charge), and the payments received. Amounts come from
 * management's sheets.
 * Where a balance is published, the server works out what was paid from what is left. The balance
 * holds more than the year's charges (fuel, an older debt): the page says so where it does. A
 * home with no balance published keeps the statement as recorded payments make it; until management
 * records a payment for the home, nothing of its is shown as paid or unpaid.
 */
export default function Charges() {
  const [data, setData] = useState<ResidentCharges | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<ResidentCharges>('/resident/installments')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const charges = data?.charges;
  const statement = data?.statement;
  const balance = data?.balance;
  const bank = data?.bank;
  // something to pay: what is due or asked in advance or, with no balance, whatever is left of the year
  const toPay = balance ? balance.total > 0 || balance.advance > 0 : Boolean(statement && (!statement.recorded || statement.balance > 0));
  const showPaid = Boolean(statement?.recorded);
  const madeOf = balance && statement ? dueMadeOf(balance, statement) : null;

  /** brings the account into view (it is at the end of the page on a phone) and puts the keyboard on its heading */
  function showAccount() {
    document.getElementById('how-to-pay')?.scrollIntoView({ block: 'start', behavior: 'instant' });
    document.getElementById('how-title')?.focus({ preventScroll: true });
  }
  const whereTo = bank && toPay && (
    <button type="button" className="fc-btn is-gold" onClick={showAccount}>
      Where to transfer
    </button>
  );

  return (
    <div className="rs-page fc-charges">
      <PageHeader title="My charges" lede="What your home is charged, what is paid and what is due." />

      {error && (
        <p className="fc-alert" role="alert">
          {error}
        </p>
      )}

      {data === undefined && !error && <p className="fc-note">Reading your statement…</p>}

      {data && (
        <p className="fc-weekly">
          <IconClock size={22} />
          <span>
            <strong>The charges are updated every week.</strong>
            {balance ? ` Last updated on ${longDay(balance.asOf)}.` : ''}
          </span>
        </p>
      )}

      {data && !balance && (!charges || !statement) && (
        <section className="fc-empty">
          <h2>Your charges are not published yet</h2>
          <p>When building management sets this year’s charges for your home, they appear here.</p>
        </section>
      )}

      {data && (balance || (charges && statement)) && (
        <div className="fc-split">
          {balance && (
            <section className="fc-maincard fc-year" aria-labelledby="due-title">
              <h2 id="due-title" className="fc-maincard-label">
                Due payment
              </h2>
              <p className="fc-maincard-figure">{money(balance.total)}</p>
              {balance.total > 0 ? (
                <dl className="fc-due-lines">
                  {balance.lines.map((line) => (
                    <div key={line.id}>
                      <dt>{line.label}</dt>
                      <dd>{money(line.amount)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="fc-maincard-note">Nothing is due.{balance.advance > 0 || statement ? '' : ' Thank you.'}</p>
              )}
              {balance.advance > 0 && (
                <>
                  <dl className="fc-due-lines is-apart">
                    <div>
                      <dt>Advance for fuel 9/10</dt>
                      <dd>{money(balance.advance)}</dd>
                    </div>
                  </dl>
                  <p className="fc-due-apart-note">Asked in advance, and not counted in the amount above.</p>
                </>
              )}
              {whereTo}
              {statement?.recorded && <PaidOfYear statement={statement} />}
              {charges && <p className="fc-year-share">Your share of the building: {charges.sharePerThousand} of 1,000</p>}
            </section>
          )}

          {/* with no balance published: the year in three figures, the one that matters large, the other two beside it */}
          {!balance && charges && statement && (
            <section className="fc-maincard fc-year" aria-label={`Your ${statement.year} in figures`}>
              {statement.recorded ? (
                <>
                  <p className="fc-maincard-label">Left to pay</p>
                  <p className="fc-maincard-figure">{money(statement.balance)}</p>
                  <PaidOfYear statement={statement} />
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
              {whereTo}
              <p className="fc-year-share">Your share of the building: {charges.sharePerThousand} of 1,000</p>
            </section>
          )}

          {charges && statement && (
            <div className="fc-split-main">
              <section aria-labelledby="statement-title">
                <h2 id="statement-title" className="fc-h2">
                  Your {statement.year} statement
                </h2>
                <div className={showPaid ? 'fc-lines' : 'fc-lines is-amounts'}>
                  {statement.lines.map((line) => (
                    <article key={line.id} className="fc-line">
                      <div className="fc-line-name">
                        <h3>{line.label}</h3>
                        <p>{line.from && line.to ? `${day(line.from)} to ${day(line.to, true)}` : line.note}</p>
                      </div>
                      {showPaid && line.status !== 'NOT_RECORDED' && <StatusTag tone={STATUS[line.status].tone} label={STATUS[line.status].label} />}
                      <dl className="fc-line-figures">
                        <div>
                          <dt>Amount</dt>
                          <dd>{money(line.amount)}</dd>
                        </div>
                        {showPaid && (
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
                      {showPaid && (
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
                {madeOf && <p className="fc-made-of">{madeOf}</p>}
              </section>

              {/* with a balance published, an empty list would read as if nothing had ever been paid */}
              {(!balance || statement.payments.length > 0) && (
                <section aria-labelledby="payments-title">
                  <h2 id="payments-title" className="fc-h2">
                    Payments received
                  </h2>
                  {balance && (
                    <p className="fc-note">
                      The payments recorded one by one; there may be others. One received after {longDay(balance.asOf)} is counted in your
                      figures at the next weekly update.
                    </p>
                  )}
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
              )}
            </div>
          )}

          <div className="fc-split-more">
            <section className="fc-card" id="how-to-pay" aria-labelledby="how-title">
              <h2 id="how-title" tabIndex={-1}>
                How to pay
              </h2>
              {bank && (
                <>
                  <p>Transfer to the building’s account:</p>
                  <BankDetails account={bank} />
                </>
              )}
              <p>
                {bank ? 'You can also hand your payment to building management;' : 'Arrange a bank transfer or hand your payment to building management;'}{' '}
                {balance ? 'the amount due here is brought up to date every week.' : 'it appears here once received.'} For a question about
                your charges, call the manager’s office.
              </p>
            </section>

            <BigRow
              to="/portal/budget"
              icon={IconPieChart}
              tone="green"
              title="What your charges pay for"
              note={`The building’s ${statement?.year ?? new Date().getFullYear()} budget, post by post`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
