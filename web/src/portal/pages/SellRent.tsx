import { useEffect, useState } from 'react';
import ListingPanel from './ListingPanel';
import { api, type MyResidence } from '../api';
import PageHeader from '../PageHeader';

/**
 * Sell or rent: offer the home on the building's public For Sale & Rent page, with the owner's
 * own photos and the home's 3D plan. One listing at a time; management reviews it first.
 */
export default function SellRent() {
  const [data, setData] = useState<MyResidence | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    api
      .get<MyResidence>('/resident/residence')
      .then(setData)
      .catch((err) => setError(err.message));
  }

  useEffect(load, []);

  const unit = data?.unit;

  return (
    <div className="rs-page">
      <PageHeader title="Sell or rent" lede="Offer your home on the building’s website, with your photos and its 3D plan." />

      {error && (
        <p className="fc-alert" role="alert">
          {error}
        </p>
      )}

      {!data && !error && <p className="fc-note">Reading your home…</p>}

      <div className="fc-split">
        <section className="fc-card" aria-labelledby="know-title">
          <h2 id="know-title">Good to know</h2>
          <ul className="fc-points">
            <li>Your name, phone number and email never appear on the listing.</li>
            <li>Building management reviews every listing before it goes on the website.</li>
            <li>Viewings, questions and offers go to the building’s broker, not to you.</li>
            <li>You can take your listing down at any time.</li>
          </ul>
        </section>

        <div className="fc-split-main">{data && <ListingPanel unitCode={unit?.number ?? ''} listings={data.listingRequests} onChange={load} />}</div>
      </div>
    </div>
  );
}
