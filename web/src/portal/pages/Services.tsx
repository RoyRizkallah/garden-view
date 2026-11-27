import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  IconArrowRight,
  IconClose,
  IconHammer,
  IconLamp,
  IconShield,
  IconSparkle,
  IconSun,
  IconWaves,
  IconWhatsapp,
  IconWrench,
} from '../../components/Icons';
import { api, ApiError, type ServiceCategory, type ServiceRequest, type ServiceStatus } from '../api';
import { useAuth } from '../AuthContext';
import PageHeader from '../PageHeader';

/** a trade residents reach directly on WhatsApp instead of through a request (number in international form, digits only) */
type Direct = { number: string; display: string };

const SERVICES: { id: ServiceCategory; title: string; blurb: string; icon: typeof IconLamp; whatsapp?: Direct }[] = [
  { id: 'ELECTRICIAN', title: 'Electrician', blurb: 'Lighting, outlets and electrical repairs', icon: IconLamp },
  {
    id: 'PLUMBER',
    title: 'Plumber',
    blurb: 'Leaks, fittings and water systems',
    icon: IconWaves,
    whatsapp: { number: '96171632631', display: '+961 71 632 631' },
  },
  { id: 'AIR_CONDITIONING', title: 'Air conditioning', blurb: 'Cooling checks and maintenance', icon: IconSun },
  { id: 'CLEANING', title: 'Cleaning', blurb: 'A fresh start for your space', icon: IconSparkle },
  { id: 'HANDYMAN', title: 'Handyman', blurb: 'Everyday fixes and small repairs', icon: IconHammer },
  { id: 'OTHER', title: 'Other', blurb: 'Tell us what you need', icon: IconWrench },
];

const STATUS_LABEL: Record<ServiceStatus, string> = {
  SUBMITTED: 'Received',
  IN_REVIEW: 'Finding a quote',
  SCHEDULED: 'Scheduled',
  DONE: 'Done',
  DECLINED: 'Closed',
};

const serviceOf = (category: ServiceCategory) => SERVICES.find((service) => service.id === category);
const titleOf = (category: ServiceCategory) => serviceOf(category)?.title ?? 'Service';

/** a WhatsApp chat with the trade, opened with who is asking and from which home */
function whatsappLink(direct: Direct, trade: string, name?: string, unit?: { block: string; number: string } | null) {
  const who = [name ? `this is ${name}` : 'this is a resident', 'from Garden View', unit ? `(residence ${unit.number}, Block ${unit.block})` : '']
    .filter(Boolean)
    .join(' ');
  const text = `Hello, ${who}. I need a ${trade.toLowerCase()}.`;
  return `https://wa.me/${direct.number}?text=${encodeURIComponent(text)}`;
}

/** the button that opens the WhatsApp chat, with the number it goes to */
function WhatsAppButton({ direct, trade, className }: { direct: Direct; trade: string; className: string }) {
  const { account } = useAuth();
  return (
    <div className={`svc-whatsapp-wrap ${className}`}>
      <a className="svc-whatsapp" href={whatsappLink(direct, trade, account?.name, account?.unit)} target="_blank" rel="noreferrer">
        <IconWhatsapp size={16} /> WhatsApp the {trade.toLowerCase()}
      </a>
      <span className="svc-whatsapp-number">{direct.display}</span>
    </div>
  );
}

export default function Services() {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [open, setOpen] = useState<ServiceCategory | 'choose' | null>(null);
  const [description, setDescription] = useState('');
  const [timing, setTiming] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('ELECTRICIAN');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** the chosen trade's WhatsApp, when residents reach it directly */
  const chosenDirect = serviceOf(category)?.whatsapp;

  function load() {
    api
      .get<{ requests: ServiceRequest[] }>('/resident/service-requests')
      .then((res) => setRequests(res.requests))
      .catch((err) => setError(err.message));
  }

  useEffect(load, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  function openFor(next: ServiceCategory | 'choose') {
    setOpen(next);
    setError(null);
    setDescription('');
    setTiming('');
    if (next !== 'choose') setCategory(next);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/resident/service-requests', {
        category,
        description,
        timing: timing.trim() || undefined,
      });
      setOpen(null);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send the request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rs-page svc-page">
      <PageHeader
        kicker="Home services"
        title="A little help for your home."
        lede="Request support from trusted, independent professionals — coordinated by Garden View."
        actions={
          <button type="button" className="rs-btn rs-btn-primary" onClick={() => openFor('choose')}>
            + New request
          </button>
        }
      />

      <aside className="svc-promise">
        <span className="svc-promise-icon">
          <IconShield size={18} />
        </span>
        <div>
          <strong>Trusted third parties. Clear expectations.</strong>
          <p>
            Garden View helps coordinate your request. Services are delivered by independent providers. We seek
            competitive quotes; prices depend on the job and are agreed with you before work begins.
          </p>
        </div>
      </aside>

      {error && !open && <div className="note-card">{error}</div>}

      <div className="svc-grid">
        {SERVICES.map((service) => (
          <article key={service.id} className="svc-card">
            <span className="svc-icon">
              <service.icon size={18} />
            </span>
            <h2>{service.title}</h2>
            <p>{service.blurb}</p>
            {service.whatsapp ? (
              <WhatsAppButton direct={service.whatsapp} trade={service.title} className="is-card" />
            ) : (
              <button type="button" onClick={() => openFor(service.id)}>
                Request support <IconArrowRight size={14} />
              </button>
            )}
          </article>
        ))}
      </div>

      <section className="svc-yours">
        <h2>Your requests</h2>
        {requests && requests.length === 0 && <p>When you ask for a trade, the request and its progress appear here.</p>}
        <ul>
          {requests?.map((request) => (
            <li key={request.id}>
              <div>
                <strong>{titleOf(request.category)}</strong>
                <span>{request.description}</span>
                {request.managementNote && <em>{request.managementNote}</em>}
              </div>
              <b className={`svc-status is-${request.status.toLowerCase()}`}>{STATUS_LABEL[request.status]}</b>
            </li>
          ))}
        </ul>
      </section>

      {open &&
        createPortal(
          <div className="svc-drawer-back" onClick={() => setOpen(null)}>
            <form
              className="svc-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="service-drawer-title"
              onClick={(event) => event.stopPropagation()}
              onSubmit={handleSubmit}
            >
            <header>
              <div>
                <p>Request support</p>
                <h2 id="service-drawer-title">{open === 'choose' ? 'What do you need?' : titleOf(category)}</h2>
              </div>
              <button type="button" className="rs-icon-btn" aria-label="Close" onClick={() => setOpen(null)}>
                <IconClose size={18} />
              </button>
            </header>
            {open === 'choose' && (
              <label>
                Trade
                <select value={category} onChange={(e) => setCategory(e.target.value as ServiceCategory)}>
                  {SERVICES.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {chosenDirect ? (
              <div className="svc-direct">
                <p>Message the {titleOf(category).toLowerCase()} directly on WhatsApp and tell them what you need.</p>
                <WhatsAppButton direct={chosenDirect} trade={titleOf(category)} className="is-wide" />
              </div>
            ) : (
              <>
                <label>
                  What should they do?
                  <textarea
                    required
                    minLength={8}
                    rows={5}
                    value={description}
                    placeholder="Where it is, and what is wrong."
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </label>
                <label>
                  When works for you
                  <input
                    value={timing}
                    placeholder="This week, mornings, after 5…"
                    onChange={(e) => setTiming(e.target.value)}
                  />
                </label>
                {error && <p className="svc-error">{error}</p>}
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Sending…' : 'Send request'}
                </button>
              </>
            )}
          </form>
          </div>,
          document.body,
        )}
    </div>
  );
}
