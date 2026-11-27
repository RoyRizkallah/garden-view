import { useMemo, useState } from 'react';
import { api, ApiError, type ResidentUnit } from '../api';
import { IconCheck, IconWhatsapp } from '../../components/Icons';
import { showNumber, signInMessage, whatsappHref, whatsappNumber } from './signIn';

// "Send sign-in details": a new temporary password for every home ticked, in one step, then a
// list to send each owner their own message on WhatsApp (or copy it). Each owner chooses their own
// password when they first sign in. The passwords are shown only here, only now.

type Result = { unitId: string; email: string; name: string; password: string };

const byHome = (a: ResidentUnit, b: ResidentUnit) =>
  a.block.localeCompare(b.block) || a.number.localeCompare(b.number, undefined, { numeric: true });

export default function SendAccess({ units, onDone }: { units: ResidentUnit[]; onDone: () => void }) {
  const homes = useMemo(() => units.filter((u) => u.account?.role === 'RESIDENT').sort(byHome), [units]);
  const notYet = homes.filter((u) => !u.account?.lastLoginAt);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(homes.map((u) => u.id)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<string | null>(null);
  const unitOf = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  if (homes.length === 0) return null;

  const pick = (ids: string[]) => setChosen(new Set(ids));
  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function make() {
    const count = chosen.size;
    if (!window.confirm(`Make ${count} new ${count === 1 ? 'password' : 'passwords'}? The password ${count === 1 ? 'this owner has' : 'these owners have'} now stops working.`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<{ results: Result[] }>('/admin/accounts/temporary-passwords', { unitIds: [...chosen] });
      setResults(res.results.sort((a, b) => byHome(unitOf.get(a.unitId)!, unitOf.get(b.unitId)!)));
      setSent(new Set());
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not make the passwords.');
    } finally {
      setBusy(false);
    }
  }

  function download() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = [
      ['Home', 'Owner', 'Phone', 'Sign-in email', 'Temporary password', 'Sign in at'],
      ...(results ?? []).map((r) => {
        const u = unitOf.get(r.unitId);
        return [u?.number ?? '', u?.ownerName ?? r.name, u?.ownerPhone ?? '', r.email, r.password, `${window.location.origin}/login`];
      }),
    ];
    const csv = '﻿' + rows.map((row) => row.map(esc).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: 'garden-view-sign-in-details.csv' }).click();
    URL.revokeObjectURL(url);
  }

  if (results) {
    return (
      <section className="ad-bulk ad-send">
        <p className="ad-label">
          <IconCheck size={14} /> {results.length} new {results.length === 1 ? 'password' : 'passwords'} ready · {sent.size} sent
        </p>
        <p>
          Send each owner their own message. The passwords are shown only now: once this list is closed they cannot be
          seen again (you can always make new ones). Each owner chooses their own password when they first sign in.
        </p>
        <ul className="ad-send-list">
          {results.map((r) => {
            const u = unitOf.get(r.unitId);
            const number = whatsappNumber(u?.ownerPhone);
            const text = signInMessage({ name: u?.ownerName ?? r.name, email: r.email, password: r.password });
            return (
              <li key={r.unitId} className={sent.has(r.unitId) ? 'is-sent' : ''}>
                <span className="ad-send-who">
                  <strong>
                    {u?.number} · {u?.ownerName ?? r.name}
                  </strong>
                  <span>
                    {r.email} · {number ? showNumber(number) : 'no phone on file'}
                  </span>
                </span>
                <span className="ad-send-actions">
                  {number && (
                    <a
                      className="ad-send-wa"
                      href={whatsappHref(number, text)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setSent((prev) => new Set(prev).add(r.unitId))}
                    >
                      <IconWhatsapp size={15} /> {sent.has(r.unitId) ? 'Sent · again' : 'Send on WhatsApp'}
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      navigator.clipboard.writeText(text).then(() => {
                        setCopied(r.unitId);
                        setSent((prev) => new Set(prev).add(r.unitId));
                      })
                    }
                  >
                    {copied === r.unitId ? 'Copied' : 'Copy message'}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
        <div className="ad-bulk-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={download}>
            Download all (CSV)
          </button>
          <button
            type="button"
            className="ad-link"
            onClick={() => {
              if (sent.size < results.length && !window.confirm('Some owners have not been sent their password. Close the list anyway?')) return;
              setResults(null);
              setOpen(false);
            }}
          >
            Close
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="ad-bulk ad-send">
      <div className="ad-bulk-head">
        <IconWhatsapp size={18} />
        <div>
          <strong>Send sign-in details</strong>
          <span>
            {homes.length} {homes.length === 1 ? 'home has' : 'homes have'} a login · {notYet.length} not signed in yet
          </span>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen((v) => !v)}>
          {open ? 'Hide' : 'Choose who'}
        </button>
      </div>

      {open && (
        <>
          <p>
            Each home ticked gets a new temporary password; the one they have now stops working. You then send each owner
            their message on WhatsApp, and they choose their own password when they first sign in.
          </p>
          <div className="ad-chips" role="group" aria-label="Quick choice">
            <button type="button" onClick={() => pick(homes.map((u) => u.id))}>
              Everyone ({homes.length})
            </button>
            <button type="button" onClick={() => pick(notYet.map((u) => u.id))}>
              Not signed in yet ({notYet.length})
            </button>
            <button type="button" onClick={() => pick([])}>
              Nobody
            </button>
          </div>
          <ul className="ad-bulk-list is-choice">
            {homes.map((u) => (
              <li key={u.id}>
                <label>
                  <input type="checkbox" checked={chosen.has(u.id)} onChange={() => toggle(u.id)} />
                  <strong>{u.number}</strong> {u.ownerName ?? u.account?.name}
                  <span className="ad-send-hint">
                    {whatsappNumber(u.ownerPhone) ? '' : ' · no phone on file'}
                    {u.account?.lastLoginAt ? ' · has signed in' : ''}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {error && <div className="note-card">{error}</div>}
          <div className="ad-bulk-actions">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || chosen.size === 0} onClick={make}>
              {busy ? 'Making passwords…' : `Make ${chosen.size} new ${chosen.size === 1 ? 'password' : 'passwords'}`}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
