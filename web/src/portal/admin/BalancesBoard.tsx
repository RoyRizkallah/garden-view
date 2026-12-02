import { useEffect, useMemo, useState } from 'react';
import { api, ApiError, type AdminBalances } from '../api';
import { AMOUNT_KEYS, draftOf, draftsFromPaste, parseBalances, readAmount, unfinishedHomes, type Draft } from './balancePaste';

// Due payments: what every home still has to pay, from the weekly balance sheets. The amounts are
// typed in, or pasted from a spreadsheet, checked against the sheet's own totals, and published to
// the owners in one go. Each owner sees their own home's on their Charges page.

type Key = (typeof AMOUNT_KEYS)[number];
const COLUMNS: { key: Key; label: string }[] = [
  { key: 'maintenance', label: 'Maintenance' },
  { key: 'fuel', label: 'Fuel' },
  { key: 'fuelAdditional', label: 'Additional fuel' },
  { key: 'fuelAdvance', label: 'Fuel advance 9/10' },
];

// whole dollars as the sheets write them, with the cents only when there are any
const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const withCents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = (value: number) => (Number.isInteger(value) ? whole : withCents).format(value);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Beirut' });
const longDay = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export default function BalancesBoard({ onPublished }: { onPublished: () => void }) {
  const [data, setData] = useState<AdminBalances | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  // chosen each time: neither today nor the last date is right for every list
  const [asOf, setAsOf] = useState('');
  const [pasted, setPasted] = useState('');
  const [pasteResult, setPasteResult] = useState<{ read: number; problems: string[] } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function load() {
    api
      .get<AdminBalances>('/admin/balances')
      .then((res) => {
        res.homes.sort((a, b) => a.block.localeCompare(b.block) || a.number.localeCompare(b.number, undefined, { numeric: true }));
        setData(res);
        setDrafts(Object.fromEntries(res.homes.map((home) => [home.unitId, draftOf(home.balance)])));
      })
      .catch((err) => setError(err.message));
  }
  useEffect(load, []);

  // each column added up, to check against the sheet
  const sums = useMemo(() => {
    const result: Record<Key, number> = { maintenance: 0, fuel: 0, fuelAdditional: 0, fuelAdvance: 0 };
    for (const draft of Object.values(drafts)) for (const key of AMOUNT_KEYS) result[key] += readAmount(draft[key]) ?? 0;
    return result;
  }, [drafts]);

  function change(unitId: string, key: Key, value: string) {
    setDone(null);
    setDrafts((prev) => ({ ...prev, [unitId]: { ...prev[unitId], [key]: value } }));
  }

  function fillFromPaste() {
    if (!data) return;
    const { amounts, problems } = parseBalances(pasted, data.homes);
    setDone(null);
    setDrafts(draftsFromPaste(amounts, data.homes));
    setPasteResult({ read: amounts.size, problems });
    if (problems.length === 0) setPasted('');
  }

  async function publish() {
    if (!data) return;
    setPublishing(true);
    setError(null);
    setDone(null);
    try {
      await api.put('/admin/balances', {
        asOf,
        version: data.version,
        balances: data.homes.map((home) => ({
          unitId: home.unitId,
          ...Object.fromEntries(AMOUNT_KEYS.map((key) => [key, readAmount(drafts[home.unitId][key])])),
        })),
      });
      setDone(`Published. The owners now see these amounts, as of ${longDay(asOf)}.`);
      setPasteResult(null);
      setAsOf('');
      load();
      onPublished();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not publish the due payments.');
    } finally {
      setPublishing(false);
    }
  }

  if (!data) return error ? <div className="note-card">{error}</div> : null;
  if (data.homes.length === 0) return null;
  const unfinished = unfinishedHomes(drafts, data.homes);

  return (
    <section className="ad-card pay-board due-board" aria-labelledby="due-title">
      <header className="pay-head">
        <div>
          <p className="ad-label">Due payments</p>
          <h2 id="due-title">What each home still has to pay</h2>
          <p className="pay-lede">
            {data.asOf
              ? `Last published as of ${longDay(data.asOf)}${data.publishedBy ? ` by ${data.publishedBy}` : ''}. Update it every week.`
              : 'Nothing is published yet. Update it every week.'}
          </p>
        </div>
        <div className="pay-totals">
          <span>
            Maintenance <strong>{money(sums.maintenance)}</strong>
          </span>
          <span>
            Fuel, with additional <strong>{money(sums.fuel + sums.fuelAdditional)}</strong>
          </span>
          <span>
            Fuel advance 9/10 <strong>{money(sums.fuelAdvance)}</strong>
          </span>
        </div>
      </header>

      <details className="due-paste">
        <summary>Paste the amounts from a spreadsheet</summary>
        <p className="pay-lede">
          One home per line, in this order: apartment, maintenance, fuel, additional fuel, fuel advance 9/10. Paste every home: the table is
          replaced, and a home left out is emptied.
        </p>
        <textarea
          rows={6}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          aria-label="Amounts to paste, one home per line"
          spellCheck={false}
        />
        <button type="button" className="btn btn-outline btn-sm" onClick={fillFromPaste} disabled={publishing || !pasted.trim()}>
          Fill the table
        </button>
      </details>
      {pasteResult && (
        <div className="note-card" role="status">
          {pasteResult.read} {pasteResult.read === 1 ? 'home' : 'homes'} filled in. Check the totals, then publish.
          {pasteResult.problems.length > 0 && (
            <ul className="due-problems">
              {pasteResult.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="due-table" role="table" aria-label="Due payments of every home">
        <div className="due-row is-head" role="row">
          <span role="columnheader">Home</span>
          {COLUMNS.map((column) => (
            <span key={column.key} role="columnheader" className="is-num">
              {column.label}
            </span>
          ))}
          <span role="columnheader" className="is-num">
            Due
          </span>
        </div>
        {data.homes.map((home) => {
          const draft = drafts[home.unitId];
          const due = (readAmount(draft.maintenance) ?? 0) + (readAmount(draft.fuel) ?? 0) + (readAmount(draft.fuelAdditional) ?? 0);
          return (
            <div key={home.unitId} className="due-row" role="row">
              <span role="cell" className="pay-who">
                <strong>{home.number}</strong>
                <span>{home.ownerName ?? `Block ${home.block}`}</span>
              </span>
              {COLUMNS.map((column) => (
                <label key={column.key} role="cell" className="due-cell">
                  <span>{column.label}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft[column.key]}
                    readOnly={publishing}
                    onChange={(e) => change(home.unitId, column.key, e.target.value)}
                    aria-label={`${home.number}, ${column.label.toLowerCase()}`}
                    aria-invalid={readAmount(draft[column.key]) === null}
                  />
                </label>
              ))}
              <span role="cell" className="is-num due-sum">
                {money(due)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="due-publish">
        <div className="form-field">
          <label htmlFor="due-as-of">Amounts as of</label>
          <input id="due-as-of" type="date" value={asOf} max={today()} onChange={(e) => setAsOf(e.target.value)} required />
        </div>
        <button type="button" className="btn btn-primary" onClick={publish} disabled={publishing || unfinished.length > 0 || !asOf}>
          {publishing ? 'Publishing…' : 'Publish to the owners'}
        </button>
      </div>
      {unfinished.length > 0 && (
        <div className="note-card" role="status">
          To publish, give every amount for {unfinished.length === data.homes.length ? 'every home' : unfinished.join(', ')}: write 0 where
          nothing is due, and thousands and cents as 1,234.50.
        </div>
      )}
      {error && (
        <div className="note-card" role="alert">
          {error}
        </div>
      )}
      {done && (
        <div className="note-card" role="status">
          {done}
        </div>
      )}
    </section>
  );
}
