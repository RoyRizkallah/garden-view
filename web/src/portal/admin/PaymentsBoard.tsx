import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, ApiError, type AdminPaymentsHome, type StatementLine } from '../api';
import { IconChevronRight, IconSearch } from '../../components/Icons';

// Payments towards the year's charges: every home, what it owes for each line (the two
// installments, the additional fuel), what it has paid and what is left. Where due payments are
// published, what was paid is worked out from what is left; before that, from the payments
// management records. The resident's Charges page shows the same statement.

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const money = (value: number) => dollars.format(Math.round(value));
const longDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const today = () => new Date().toISOString().slice(0, 10);
const METHODS = ['Bank transfer', 'Cash', 'Cheque', 'Other'];
const FILTERS = ['All', 'Still owing', 'Paid in full'] as const;
type Filter = (typeof FILTERS)[number];

const byHome = (a: AdminPaymentsHome, b: AdminPaymentsHome) =>
  a.block.localeCompare(b.block) || a.number.localeCompare(b.number, undefined, { numeric: true });

/** "paid of amount" for a line, coloured by how far it is paid */
function LineCell({ line }: { line: StatementLine | undefined }) {
  if (!line) return <span className="pay-cell is-none">—</span>;
  const tone = line.balance <= 0 ? 'is-paid' : line.paid > 0 ? 'is-part' : 'is-due';
  return (
    <span className={`pay-cell ${tone}`} title={`${line.label}: paid ${money(line.paid)} of ${money(line.amount)}`}>
      {line.balance <= 0 ? 'Paid' : money(line.balance)}
    </span>
  );
}

/** @param published counts the due payments published meanwhile: the figures are read again after each */
export default function PaymentsBoard({ published }: { published: number }) {
  const [year, setYear] = useState<number | null>(null);
  const [asOf, setAsOf] = useState<string | null>(null);
  const [homes, setHomes] = useState<AdminPaymentsHome[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('All');
  const [search, setSearch] = useState('');

  function load() {
    api
      .get<{ year: number; asOf: string | null; homes: AdminPaymentsHome[] }>('/admin/payments')
      .then((res) => {
        setYear(res.year);
        setAsOf(res.asOf);
        setHomes(res.homes.sort(byHome));
      })
      .catch((err) => setError(err.message));
  }
  useEffect(load, [published]);

  const totals = useMemo(() => {
    const list = homes ?? [];
    return {
      due: list.reduce((sum, home) => sum + home.statement.due, 0),
      paid: list.reduce((sum, home) => sum + home.statement.paid, 0),
      left: list.reduce((sum, home) => sum + home.statement.balance, 0),
      clear: list.filter((home) => home.statement.balance <= 0).length,
    };
  }, [homes]);

  const shown = useMemo(() => {
    let list = homes ?? [];
    if (filter === 'Still owing') list = list.filter((home) => home.statement.balance > 0);
    if (filter === 'Paid in full') list = list.filter((home) => home.statement.balance <= 0);
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((home) => `${home.number} ${home.block} ${home.ownerName ?? ''}`.toLowerCase().includes(q));
    return list;
  }, [homes, filter, search]);

  if (error) return <div className="note-card">{error}</div>;
  if (!homes) return null;
  if (homes.length === 0) return null;

  const lineIds = homes[0].statement.lines.map((line) => ({ id: line.id, label: line.label }));

  return (
    <section className="ad-card pay-board" aria-labelledby="payments-title">
      <header className="pay-head">
        <div>
          <p className="ad-label">Payments {year}</p>
          <h2 id="payments-title">Who has paid what</h2>
          <p className="pay-lede">
            {asOf
              ? `What each home has paid of its ${year} charges is worked out from the due payments published above (${longDay(asOf)}). A payment recorded here is listed for the owner at once; these figures follow with the next due payments. Fuel, and anything due beyond the ${year} charges, are not in them.`
              : 'Record a payment when it is received; the owner sees it on their Charges page at once.'}
          </p>
        </div>
        <div className="pay-totals">
          <span>
            Charged <strong>{money(totals.due)}</strong>
          </span>
          <span className="is-paid">
            Received <strong>{money(totals.paid)}</strong>
          </span>
          <span className="is-left">
            Left for {year} <strong>{money(totals.left)}</strong>
          </span>
          <span>
            Paid in full{' '}
            <strong>
              {totals.clear} of {homes.length}
            </strong>
          </span>
        </div>
      </header>

      <div className="ad-toolbar">
        <div className="admin-resident-search">
          <IconSearch size={16} />
          <input type="search" placeholder="Search home or owner" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="ad-chips" role="group" aria-label="Show">
          {FILTERS.map((option) => (
            <button key={option} type="button" aria-pressed={filter === option} onClick={() => setFilter(option)}>
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="pay-table" role="table" aria-label={`Payments ${year}`}>
        <div className="pay-row is-head" role="row">
          <span role="columnheader">Home</span>
          {lineIds.map((line) => (
            <span key={line.id} role="columnheader" className="is-num">
              {line.label}
            </span>
          ))}
          <span role="columnheader" className="is-num">
            Paid
          </span>
          <span role="columnheader" className="is-num">
            Left
          </span>
          <span />
        </div>
        {shown.map((home) => {
          const isOpen = open === home.unitId;
          const s = home.statement;
          return (
            <div key={home.unitId} className={`pay-home${isOpen ? ' is-open' : ''}`}>
              <button type="button" className="pay-row" role="row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : home.unitId)}>
                <span role="cell" className="pay-who">
                  <strong>{home.number}</strong>
                  <span>{home.ownerName ?? `Block ${home.block}`}</span>
                </span>
                {lineIds.map((line) => (
                  <span key={line.id} role="cell" className="is-num">
                    <LineCell line={s.lines.find((item) => item.id === line.id)} />
                  </span>
                ))}
                <span role="cell" className="is-num">
                  {money(s.paid)}
                </span>
                <span role="cell" className={`is-num is-strong${s.balance <= 0 ? ' is-clear' : ''}`}>
                  {s.balance <= 0 ? 'Nothing' : money(s.balance)}
                </span>
                <IconChevronRight size={16} className="ad-chevron" />
              </button>
              {isOpen && <HomePayments home={home} fromBalance={asOf !== null} onChange={load} />}
            </div>
          );
        })}
        {shown.length === 0 && <p className="portal-empty-note">No homes match.</p>}
      </div>
    </section>
  );
}

/** one home: each line with what is left and a form to record a payment, and the payments so far */
function HomePayments({ home, fromBalance, onChange }: { home: AdminPaymentsHome; fromBalance: boolean; onChange: () => void }) {
  // a balance does not move when a payment is recorded: what is left is offered as the amount only where it does
  const offered = (line: StatementLine) => (!fromBalance && line.balance > 0 ? line.balance : '');

  const [recording, setRecording] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function record(e: FormEvent<HTMLFormElement>, line: StatementLine) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api.post('/admin/payments', {
        unitId: home.unitId,
        line: line.id,
        amount: Number(form.get('amount')),
        paidOn: String(form.get('paidOn')),
        method: String(form.get('method') ?? '') || undefined,
        note: String(form.get('note') ?? '').trim() || undefined,
      });
      setRecording(null);
      onChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record the payment.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string, label: string, amount: number) {
    if (!window.confirm(`Delete the payment of ${money(amount)} for ${label}? Use this only for a payment entered by mistake.`)) return;
    try {
      await api.delete(`/admin/payments/${id}`);
      onChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete the payment.');
    }
  }

  return (
    <div className="pay-detail">
      <ul className="pay-lines">
        {home.statement.lines.map((line) => (
          <li key={line.id}>
            <div className="pay-line">
              <span>
                <strong>{line.label}</strong>
                <span>
                  {money(line.amount)} · paid {money(line.paid)} · {line.balance <= 0 ? 'nothing left' : `${money(line.balance)} left`}
                </span>
              </span>
              {recording !== line.id && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setRecording(line.id)}>
                  Record payment
                </button>
              )}
            </div>
            {recording === line.id && (
              <form className="pay-form" onSubmit={(e) => record(e, line)}>
                <label>
                  Amount ($)
                  <input name="amount" type="number" min={1} step="0.01" required defaultValue={offered(line)} autoFocus />
                </label>
                <label>
                  Paid on
                  <input name="paidOn" type="date" required defaultValue={today()} max={today()} />
                </label>
                <label>
                  How
                  <select name="method" defaultValue="Bank transfer">
                    {METHODS.map((method) => (
                      <option key={method}>{method}</option>
                    ))}
                  </select>
                </label>
                <label className="is-wide">
                  Note (optional)
                  <input name="note" placeholder="Receipt number, bank reference…" maxLength={500} />
                </label>
                <div className="pay-form-actions">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                    {busy ? 'Saving…' : 'Save payment'}
                  </button>
                  <button type="button" className="ad-link" onClick={() => setRecording(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
      {error && <div className="note-card">{error}</div>}
      <p className="ad-label">Payments received</p>
      {home.statement.payments.length === 0 ? (
        <p className="pay-none">None recorded yet.</p>
      ) : (
        <ul className="pay-history">
          {home.statement.payments.map((payment) => (
            <li key={payment.id}>
              <span>{new Date(`${payment.paidOn}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <span>
                {payment.lineLabel}
                {payment.method ? ` · ${payment.method}` : ''}
                {payment.note ? ` · ${payment.note}` : ''}
              </span>
              <strong>{money(payment.amount)}</strong>
              <button type="button" className="ad-link" onClick={() => remove(payment.id, payment.lineLabel, payment.amount)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
