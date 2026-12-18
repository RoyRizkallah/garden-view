import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, ApiError, mediaUrl, type GvDocument } from '../api';
import EmptyState from '../EmptyState';
import { byDate, dateNote } from '../documentDates';
import { IconDocument } from '../../components/Icons';
import { DOCUMENT_CATEGORIES, categoryRank } from '../../data/documentCategories';

// Building documents for residents: the quarterly letters, updates and budget. A PDF (or an image, such as
// a scanned letter) is uploaded here and appears at once on the residents' Documents page, under
// the date written on it: read from a PDF by the server, or given here.

const MAX_BYTES = 20 * 1024 * 1024;

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

export default function AdminDocuments() {
  const [documents, setDocuments] = useState<GvDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dating, setDating] = useState<string | null>(null);

  function load() {
    api
      .get<{ documents: GvDocument[] }>('/admin/documents')
      .then((res) => setDocuments(res.documents))
      .catch((err) => setError(err.message));
  }
  useEffect(load, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return setError('Choose the file to publish.');
    if (file.size > MAX_BYTES) return setError('The file is larger than 20 MB.');
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/admin/documents', { title: form.get('title'), category: form.get('category'), dataUrl: await readAsDataUrl(file), datedOn: form.get('datedOn') || undefined });
      formEl.reset();
      setFile(null);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not publish the document.');
    } finally {
      setSubmitting(false);
    }
  }

  async function saveDate(e: FormEvent<HTMLFormElement>, d: GvDocument) {
    e.preventDefault();
    setError(null);
    try {
      await api.patch(`/admin/documents/${d.id}`, { datedOn: new FormData(e.currentTarget).get('datedOn') });
      setDating(null);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the date.');
    }
  }

  async function remove(d: GvDocument) {
    if (!window.confirm(`Remove "${d.title}" from the resident portal?`)) return;
    await api.delete(`/admin/documents/${d.id}`);
    load();
  }

  const grouped = useMemo(() => {
    const map = new Map<string, GvDocument[]>();
    for (const d of documents ?? []) map.set(d.category, [...(map.get(d.category) ?? []), d]);
    for (const list of map.values()) list.sort(byDate);
    return Array.from(map.entries()).sort(([a], [b]) => categoryRank(a) - categoryRank(b));
  }, [documents]);

  return (
    <div className="portal-page">
      <p className="eyebrow">Documents</p>
      <h1>Building Documents</h1>
      <p className="portal-page-lede">Publish the quarterly letters, updates and budget. Residents can open them from their portal.</p>

      <form className="portal-request-panel" onSubmit={submit}>
        <div className="portal-inline-form">
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="title">Title</label>
              <input id="title" name="title" required maxLength={140} placeholder="e.g. Quarterly letter, Q3 2026" />
            </div>
            <div className="form-field">
              <label htmlFor="category">Category</label>
              <select id="category" name="category" defaultValue={DOCUMENT_CATEGORIES[0]}>
                {DOCUMENT_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="file">File</label>
            <input id="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
            <small className="ad-hint">PDF, JPEG, PNG or WebP, up to 20 MB.</small>
          </div>
          <div className="form-field">
            <label htmlFor="datedOn">Date on the letter (optional)</label>
            <input id="datedOn" name="datedOn" type="date" />
            <small className="ad-hint">Leave it empty and the date is read from the PDF.</small>
          </div>
          {error && <div className="note-card">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Publishing…' : 'Publish to residents'}
          </button>
        </div>
      </form>

      {documents && documents.length === 0 && (
        <EmptyState icon={<IconDocument size={22} />} title="Nothing published yet">
          Published documents are listed here by category. Residents see them immediately.
        </EmptyState>
      )}

      {grouped.map(([category, docs]) => (
        <div key={category} style={{ marginBottom: 28 }}>
          <p className="portal-booking-step" style={{ marginTop: 0 }}>
            {category}
          </p>
          <ul className="ad-doc-list">
            {docs.map((d) => (
              <li key={d.id}>
                <IconDocument size={18} />
                <a href={mediaUrl(d.fileUrl)} target="_blank" rel="noreferrer">
                  <strong>{d.title}</strong>
                  <span>{d.datedOn ? dateNote(d) : `${dateNote(d)}. No date found in the file.`}</span>
                </a>
                {dating === d.id ? (
                  <form className="ad-doc-date" onSubmit={(e) => saveDate(e, d)}>
                    <input name="datedOn" type="date" required defaultValue={d.datedOn ?? ''} aria-label={`Date on ${d.title}`} autoFocus />
                    <button type="submit">Save</button>
                    <button type="button" onClick={() => setDating(null)}>
                      Cancel
                    </button>
                  </form>
                ) : (
                  <button type="button" className="ad-doc-redate" onClick={() => setDating(d.id)} aria-label={`${d.datedOn ? 'Change' : 'Set'} the date of ${d.title}`}>
                    {d.datedOn ? 'Change date' : 'Set date'}
                  </button>
                )}
                <button type="button" className="admin-delete-link" onClick={() => remove(d)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
