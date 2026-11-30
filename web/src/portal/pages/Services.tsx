import { useEffect, useState } from 'react';
import { IconHammer, IconLamp, IconSparkle, IconSun, IconWaves, IconWhatsapp, IconWrench } from '../../components/Icons';
import { api, type ServiceCategory, type ServiceRequest, type ServiceStatus } from '../api';
import { useAuth } from '../AuthContext';
import PageHeader from '../PageHeader';
import { BigRow, StatusTag, type RowTone, type TagTone } from '../facade/ui';

/** home services are arranged on WhatsApp, one number for every trade (international form, digits only) */
const HOME_SERVICES_WHATSAPP = { number: '96171632631', display: '+961 71 632 631' };

type Service = {
  id: ServiceCategory;
  title: string;
  blurb: string;
  icon: typeof IconLamp;
  tone: RowTone;
  /** what the resident asks for, in the WhatsApp message: "I need …" */
  need: string;
};

const SERVICES: Service[] = [
  { id: 'ELECTRICIAN', title: 'Electrician', blurb: 'Lighting, sockets and electrical repairs', icon: IconLamp, tone: 'gold', need: 'an electrician' },
  { id: 'PLUMBER', title: 'Plumber', blurb: 'Leaks, taps and water systems', icon: IconWaves, tone: 'sky', need: 'a plumber' },
  { id: 'AIR_CONDITIONING', title: 'Air conditioning', blurb: 'Cooling checks and maintenance', icon: IconSun, tone: 'clay', need: 'air-conditioning service' },
  { id: 'CLEANING', title: 'Cleaning', blurb: 'A clean of your home', icon: IconSparkle, tone: 'green', need: 'cleaning' },
  { id: 'HANDYMAN', title: 'Handyman', blurb: 'Everyday fixes and small repairs', icon: IconHammer, tone: 'stone', need: 'a handyman' },
  { id: 'OTHER', title: 'Something else', blurb: 'Tell us what you need', icon: IconWrench, tone: 'stone', need: 'some help at home' },
];

const STATUS: Record<ServiceStatus, { label: string; tone: TagTone }> = {
  SUBMITTED: { label: 'Received', tone: 'none' },
  IN_REVIEW: { label: 'Finding a quote', tone: 'part' },
  SCHEDULED: { label: 'Scheduled', tone: 'part' },
  DONE: { label: 'Done', tone: 'paid' },
  DECLINED: { label: 'Closed', tone: 'none' },
};

const titleOf = (category: ServiceCategory) => SERVICES.find((service) => service.id === category)?.title ?? 'Service';

/** a WhatsApp chat for the trade, opened with who is asking, from which home, and what for */
function whatsappLink(need: string, name?: string, unit?: { block: string; number: string } | null) {
  const who = [name ? `this is ${name}` : 'this is a resident', 'from Garden View', unit ? `(residence ${unit.number}, Block ${unit.block})` : '']
    .filter(Boolean)
    .join(' ');
  return `https://wa.me/${HOME_SERVICES_WHATSAPP.number}?text=${encodeURIComponent(`Hello, ${who}. I need ${need}.`)}`;
}

/**
 * Home services: a trade for work inside the resident's home. Every trade is reached on the same
 * WhatsApp number; each row opens the chat with the resident's name, home and need already
 * written. Requests sent through the portal before the services moved to WhatsApp stay listed.
 */
export default function Services() {
  const { account } = useAuth();
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ requests: ServiceRequest[] }>('/resident/service-requests')
      .then((res) => setRequests(res.requests))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="rs-page">
      <PageHeader title="Plumber or electrician" lede="Help with work inside your home, arranged with you on WhatsApp." />

      <div className="fc-split is-even">
        <div>
          <section className="fc-card fc-contact" aria-labelledby="how-title">
            <span className="fc-contact-icon" aria-hidden="true">
              <IconWhatsapp size={28} />
            </span>
            <div>
              <h2 id="how-title">Every request is answered on WhatsApp</h2>
              <p className="fc-contact-number">{HOME_SERVICES_WHATSAPP.display}</p>
              <p>
                Choose what you need below: a chat opens with your name and your apartment already written. The work is
                done by independent providers, and the price is agreed with you before it begins.
              </p>
            </div>
          </section>
        </div>

        <section className="fc-split-main" aria-labelledby="trades-title">
          <h2 id="trades-title" className="fc-h2">
            What do you need?
          </h2>
          <div className="fc-rows">
            {SERVICES.map((service) => (
              <BigRow
                key={service.id}
                href={whatsappLink(service.need, account?.name, account?.unit)}
                external
                icon={service.icon}
                tone={service.tone}
                title={service.title}
                note={service.blurb}
              />
            ))}
          </div>

          {error && (
            <p className="fc-alert" role="alert">
              {error}
            </p>
          )}

          {/* requests sent through the portal before home services moved to WhatsApp */}
          {requests && requests.length > 0 && (
            <>
              <h2 className="fc-h2">Your earlier requests</h2>
              <ul className="fc-items">
                {requests.map((request) => (
                  <li key={request.id} className="fc-item">
                    <div className="fc-item-head">
                      <h3>{titleOf(request.category)}</h3>
                      <StatusTag tone={STATUS[request.status].tone} label={STATUS[request.status].label} />
                    </div>
                    <p>{request.description}</p>
                    {request.managementNote && <p className="fc-item-reply">Building management: {request.managementNote}</p>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
