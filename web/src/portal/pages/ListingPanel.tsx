import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { api, ApiError, mediaUrl, type Furnished, type ListingRequest, type ListingStatus, type ListingType } from '../api';
import { preparePhoto, PhotoPrepError, ACCEPTED_TYPES, type PreparedPhoto } from '../preparePhoto';
import { priceLabel, availabilityLabel, FURNISHED_LABEL } from '../../data/listings';
import { StatusTag } from '../facade/ui';
import { IconCheck, IconImage } from '../../components/Icons';

// Selling or renting out your home, from the resident's side: one listing at a time per home,
// with the owner's own photos. It goes live on the public For Sale & Rent page when building
// management approves it, and the owner can take it down whenever they like.

const MAX_PHOTOS = 12;
const OPEN: ListingStatus[] = ['PENDING', 'REVIEWING', 'APPROVED'];

const FURNISHED_OPTIONS: { value: Furnished; label: string }[] = [
  { value: 'FURNISHED', label: 'Furnished' },
  { value: 'SEMI_FURNISHED', label: 'Partly furnished' },
  { value: 'UNFURNISHED', label: 'Unfurnished' },
];
const LEASE_DURATIONS = ['6 months', '1 year', '2 years', 'Flexible'];

const CLOSED_LABEL: Partial<Record<ListingStatus, string>> = {
  DECLINED: 'Not approved',
  WITHDRAWN: 'Taken down',
};

type Props = {
  unitCode: string;
  listings: ListingRequest[];
  onChange: () => void;
};

export default function ListingPanel({ unitCode, listings, onChange }: Props) {
  const open = listings.find((l) => OPEN.includes(l.status));
  const past = listings.filter((l) => !OPEN.includes(l.status));
  return (
    <div className="fc-listing">
      {open ? <ListingStatusCard listing={open} onChange={onChange} /> : <ListingForm unitCode={unitCode} onSubmitted={onChange} />}
      {past.length > 0 && (
        <section aria-labelledby="earlier-title">
          <h2 id="earlier-title" className="fc-h2">
            Earlier listings
          </h2>
          <ul className="fc-items">
            {past.map((l) => (
              <li key={l.id} className="fc-item">
                <div className="fc-item-head">
                  <h3>
                    {l.type === 'SALE' ? 'For sale' : 'For rent'}, {priceLabel(l)}
                  </h3>
                  <StatusTag tone="none" label={CLOSED_LABEL[l.status] ?? 'Closed'} />
                </div>
                <p className="fc-item-when">
                  {new Date(l.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ---------- a listing in progress ---------- */

function ListingStatusCard({ listing: l, onChange }: { listing: ListingRequest; onChange: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = l.status === 'APPROVED';
  const steps = ['Sent to building management', 'Under review', 'Live on the website'];
  // sending is done as soon as the listing exists; it is under review only once management opens it
  const done = live ? steps.length : 1;
  const current = l.status === 'REVIEWING' ? 1 : -1;

  async function withdraw() {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/resident/listing-requests/${l.id}/withdraw`);
      onChange();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not take the listing down. Please try again.');
      setBusy(false);
    }
  }

  const available = availabilityLabel(l.availableFrom);
  return (
    <section className="fc-card" aria-labelledby="listing-title">
      <h2 id="listing-title">{live ? 'Your listing is on the website' : 'Your listing is with building management'}</h2>
      <p>
        {live
          ? 'It is live on the public For Sale & Rent page.'
          : 'Building management reviews it before it goes on the website. You will see it change here.'}
      </p>

      <ol className="fc-steps" aria-label="Where your listing stands">
        {steps.map((name, index) => {
          const isDone = index < done;
          const isCurrent = index === current;
          return (
            <li key={name} className={isDone ? 'is-done' : isCurrent ? 'is-current' : undefined} aria-current={isCurrent ? 'step' : undefined}>
              <span className="fc-step-mark" aria-hidden="true">
                {isDone ? <IconCheck size={16} /> : index + 1}
              </span>
              <span className="fc-step-text">
                <strong>{name}</strong>
                <span>{isDone ? 'Done' : isCurrent ? 'Now' : index === done ? 'Next' : 'Not yet'}</span>
              </span>
            </li>
          );
        })}
      </ol>

      {l.photos.length > 0 && (
        <ul className="fc-photo-grid" aria-label="The photos on your listing">
          {l.photos.map((photo, index) => (
            <li key={photo.id}>
              <img src={mediaUrl(photo.url)} alt={`Listing photo ${index + 1}`} loading="lazy" />
              {index === 0 && <span className="fc-shot-tag">Cover</span>}
            </li>
          ))}
        </ul>
      )}

      <dl className="fc-facts">
        <div>
          <dt>Listing</dt>
          <dd>{l.type === 'SALE' ? 'For sale' : 'For rent'}</dd>
        </div>
        <div>
          <dt>{l.type === 'SALE' ? 'Asking price' : 'Monthly rent'}</dt>
          <dd>{priceLabel(l)}</dd>
        </div>
        {available && (
          <div>
            <dt>Available</dt>
            <dd>{available.replace('Available ', '')}</dd>
          </div>
        )}
        {l.furnished && (
          <div>
            <dt>Furnishing</dt>
            <dd>{FURNISHED_LABEL[l.furnished]}</dd>
          </div>
        )}
        {l.leaseDuration && (
          <div>
            <dt>Lease</dt>
            <dd>{l.leaseDuration}</dd>
          </div>
        )}
      </dl>

      {l.description && (
        <div className="fc-listing-text">
          <h3>Description on the website</h3>
          <p>{l.description}</p>
        </div>
      )}
      {l.notes && (
        <div className="fc-listing-text">
          <h3>Your note to building management (private)</h3>
          <p>{l.notes}</p>
        </div>
      )}

      {error && (
        <p className="fc-alert" role="alert">
          {error}
        </p>
      )}

      <div className="fc-listing-actions">
        {live && (
          <a className="fc-btn" href={`/listings?listing=${encodeURIComponent(l.id)}`} target="_blank" rel="noreferrer">
            See it on the website
          </a>
        )}
        {confirming ? (
          <div className="fc-listing-confirm" role="alert">
            <p>{live ? 'Take this listing off the website now?' : 'Withdraw this listing?'}</p>
            <button type="button" className="fc-btn" onClick={withdraw} disabled={busy}>
              {busy ? 'Taking it down…' : live ? 'Yes, take it down' : 'Yes, withdraw it'}
            </button>
            <button type="button" className="fc-btn is-plain" onClick={() => setConfirming(false)} disabled={busy}>
              No, keep it
            </button>
          </div>
        ) : (
          <button type="button" className="fc-btn is-plain" onClick={() => setConfirming(true)}>
            {live ? 'Take down my listing' : 'Withdraw my listing'}
          </button>
        )}
      </div>
    </section>
  );
}

/* ---------- a new listing ---------- */

function ListingForm({ unitCode, onSubmitted }: { unitCode: string; onSubmitted: () => void }) {
  const [type, setType] = useState<ListingType>('SALE');
  const [furnished, setFurnished] = useState<Furnished | null>(null);
  const [photos, setPhotos] = useState<PreparedPhoto[]>([]);
  const [preparing, setPreparing] = useState<{ done: number; total: number } | null>(null);
  const [photoErrors, setPhotoErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [descLength, setDescLength] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  async function addFiles(files: FileList | File[]) {
    const list = [...files].slice(0, MAX_PHOTOS - photos.length);
    const skipped = files.length - list.length;
    if (list.length === 0) return;
    const errors: string[] = skipped > 0 ? [`Only ${MAX_PHOTOS} photos can be added; ${skipped} ${skipped === 1 ? 'was' : 'were'} left out.`] : [];
    setPreparing({ done: 0, total: list.length });
    for (const [i, file] of list.entries()) {
      try {
        const p = await preparePhoto(file);
        setPhotos((prev) => [...prev, p]);
      } catch (err) {
        errors.push(err instanceof PhotoPrepError ? err.message : `"${file.name}" could not be added.`);
      }
      setPreparing({ done: i + 1, total: list.length });
    }
    setPreparing(null);
    setPhotoErrors(errors);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files);
  }

  const makeCover = (key: string) => setPhotos((prev) => [prev.find((p) => p.key === key)!, ...prev.filter((p) => p.key !== key)]);
  const remove = (key: string) => setPhotos((prev) => prev.filter((p) => p.key !== key));

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (photos.length === 0) {
      setError('Add at least one photo of your home. Listings are only shown with the owner’s own photos.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    try {
      await api.post('/resident/listing-requests', {
        type,
        askingPrice: form.get('askingPrice') ? Number(form.get('askingPrice')) : undefined,
        availableFrom: type === 'RENT' ? form.get('availableFrom') || undefined : undefined,
        leaseDuration: type === 'RENT' ? form.get('leaseDuration') || undefined : undefined,
        furnished: furnished ?? undefined,
        description: String(form.get('description') ?? '').trim() || undefined,
        notes: String(form.get('notes') ?? '').trim() || undefined,
        photos: photos.map(({ dataUrl, width, height }) => ({ dataUrl, width, height })),
      });
      onSubmitted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your listing. Please try again.');
      setSubmitting(false);
    }
  }

  const totalMb = photos.reduce((n, p) => n + p.bytes, 0) / 1024 / 1024;

  return (
    <section className="fc-card" aria-labelledby="new-listing-title">
      <h2 id="new-listing-title">List your home</h2>
      <p>Add your photos and your terms. Building management reviews the listing, then it goes on the website.</p>

      <form className="fc-form" onSubmit={handleSubmit} noValidate>
        <div className="fc-field">
          <span id="type-label">Do you want to sell or to rent?</span>
          <div className="fc-choice fc-choice-two" role="group" aria-labelledby="type-label">
            <button type="button" className={type === 'SALE' ? 'is-on' : undefined} aria-pressed={type === 'SALE'} onClick={() => setType('SALE')}>
              Sell
            </button>
            <button type="button" className={type === 'RENT' ? 'is-on' : undefined} aria-pressed={type === 'RENT'} onClick={() => setType('RENT')}>
              Rent
            </button>
          </div>
        </div>

        <div className="fc-field">
          <span id="photos-label">Photos of your home (at least one)</span>
          <div
            className={`fc-drop${dragging ? ' is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            {photos.length > 0 && (
              <ul className="fc-photo-grid">
                {photos.map((p, i) => (
                  <li key={p.key}>
                    <img src={p.dataUrl} alt={`Photo ${i + 1}`} />
                    {i === 0 && <span className="fc-shot-tag">Cover</span>}
                    <div className="fc-photo-actions">
                      {i > 0 && (
                        <button type="button" onClick={() => makeCover(p.key)} aria-label={`Make photo ${i + 1} the cover`}>
                          Make cover
                        </button>
                      )}
                      <button type="button" onClick={() => remove(p.key)} aria-label={`Remove photo ${i + 1}`}>
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {photos.length < MAX_PHOTOS && (
              <button type="button" className="fc-btn is-plain" aria-describedby="photos-label" onClick={() => input.current?.click()} disabled={!!preparing}>
                <IconImage size={22} />
                {preparing
                  ? `Preparing photo ${Math.min(preparing.done + 1, preparing.total)} of ${preparing.total}…`
                  : photos.length
                    ? 'Add more photos'
                    : 'Choose photos'}
              </button>
            )}
            <input
              ref={input}
              type="file"
              accept={ACCEPTED_TYPES.join(',')}
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) void addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
          <span className="fc-hint">
            {photos.length === 0
              ? `Up to ${MAX_PHOTOS}. The living room, bedrooms, kitchen, balcony and view work best.`
              : `${photos.length} of ${MAX_PHOTOS} added. The first photo is the cover. Photos are made smaller before they are sent (${totalMb.toFixed(1)} MB in all) and where they were taken is removed.`}
          </span>
          {photoErrors.map((message) => (
            <p key={message} className="fc-alert" role="alert">
              {message}
            </p>
          ))}
        </div>

        <label className="fc-field">
          <span>{type === 'SALE' ? 'Asking price, in US dollars' : 'Monthly rent, in US dollars'}</span>
          <input name="askingPrice" type="number" inputMode="numeric" min={0} step={type === 'SALE' ? 1000 : 50} />
          <span className="fc-hint">Leave it empty to show “price on request”.</span>
        </label>

        {/* when it is free and for how long are questions for a rental; a home for sale has neither */}
        {type === 'RENT' && (
          <label className="fc-field">
            <span>Available from</span>
            <input name="availableFrom" type="date" />
          </label>
        )}

        {type === 'RENT' && (
          <label className="fc-field">
            <span>Length of the lease</span>
            <select name="leaseDuration" defaultValue="">
              <option value="">Not decided</option>
              {LEASE_DURATIONS.map((duration) => (
                <option key={duration} value={duration}>
                  {duration}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="fc-field">
          <span id="furnished-label">Is it furnished? (You can leave this out.)</span>
          <div className="fc-choice" role="group" aria-labelledby="furnished-label">
            {FURNISHED_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={furnished === option.value ? 'is-on' : undefined}
                aria-pressed={furnished === option.value}
                onClick={() => setFurnished(furnished === option.value ? null : option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <label className="fc-field">
          <span>Description for the website</span>
          <textarea name="description" rows={4} maxLength={1200} onChange={(e) => setDescLength(e.target.value.length)} />
          <span className="fc-hint">
            What makes {unitCode || 'your home'} special: the layout, the light, recent renovations, the view. {descLength} of 1,200 letters used.
          </span>
        </label>

        <label className="fc-field">
          <span>Private note to building management</span>
          <textarea name="notes" rows={3} maxLength={2000} />
          <span className="fc-hint">Best times for viewings, anything they should know. It is not shown on the website.</span>
        </label>

        {error && (
          <p className="fc-alert" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="fc-btn" disabled={submitting || !!preparing}>
          {submitting ? `Sending ${photos.length} photo${photos.length === 1 ? '' : 's'}…` : 'Send for review'}
        </button>
      </form>
    </section>
  );
}
