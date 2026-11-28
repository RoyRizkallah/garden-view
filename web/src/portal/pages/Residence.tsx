import { useEffect, useMemo, useState } from 'react';
import ResidencePlan from '../../components/ResidencePlan';
import { api, type MyResidence } from '../api';
import { useAuth } from '../AuthContext';
import { UNIT_KIND_LABEL } from '../../data/buildingExplorer';
import { floorsLabel } from '../../data/listings';
import { formatSqm, useUnitArea } from '../../data/planAreas';
import { matchResidence } from '../../data/useUnitPlan';
import Facade from '../facade/Facade';
import Sky from '../facade/Sky';
import { useSky } from '../facade/useSky';
import { BigRow } from '../facade/ui';
import { IconTag } from '../../components/Icons';

/**
 * My residence: the resident's block at this hour with their home marked, the home's facts in
 * large type (where it is, what kind, its measured areas), then its 3D plan as built.
 */
export default function Residence() {
  const { account } = useAuth();
  const { phase } = useSky();
  const [data, setData] = useState<MyResidence | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<MyResidence>('/resident/residence')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const unit = data?.unit;
  const block = unit?.block ?? account?.unit?.block ?? '';
  const number = unit?.number ?? account?.unit?.number ?? '';
  const residence = useMemo(() => matchResidence(block, number), [block, number]);
  const area = useUnitArea(residence);
  const home = residence ? { block: residence.block, stack: residence.stack, floors: residence.floors } : null;

  return (
    <div className="rs-page fc-residence">
      <Sky phase={phase} className="fc-residence-sky">
        <div className="fc-home-hello">
          <p className="fc-home-date">Your home</p>
          <h1>Residence {residence?.apartment ?? number}</h1>
        </div>
        {/* the home's own block close up; a home the plan set does not list is shown the whole building */}
        <div className="fc-home-picture">
          <Facade phase={phase} home={home} focus={residence?.block ?? 'all'} label={residence ? `${residence.apartment}, your home` : undefined} />
        </div>
      </Sky>

      <div className="fc-residence-sheet">
        {error && (
          <p className="fc-alert" role="alert">
            {error}
          </p>
        )}

        <section className="fc-card" aria-labelledby="facts-title">
          <h2 id="facts-title">About your home</h2>
          <dl className="fc-facts">
            <div>
              <dt>Block</dt>
              <dd>{residence?.block ?? (block || 'Not known')}</dd>
            </div>
            {residence && (
              <div>
                <dt>{residence.floors.length > 1 ? 'Levels' : 'Level'}</dt>
                <dd>{floorsLabel(residence.floors).replace(' & ', ' and ')}</dd>
              </div>
            )}
            {residence && (
              <div>
                <dt>Kind of home</dt>
                <dd>{UNIT_KIND_LABEL[residence.kind].split(' · ')[0]}</dd>
              </div>
            )}
            {area?.complete && area.netSqm !== undefined && (
              <div>
                <dt>Inside</dt>
                <dd>{formatSqm(area.netSqm)}</dd>
              </div>
            )}
            {area?.complete && area.outdoorSqm ? (
              <div>
                <dt>Balconies and terraces</dt>
                <dd>{formatSqm(area.outdoorSqm)}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        <section aria-labelledby="plan-title">
          <h2 id="plan-title" className="fc-h2">
            Your floor plan
          </h2>
          <p className="fc-note">
            {residence
              ? 'The 3D plan of your home as built, measured from the building’s drawings.'
              : 'Your floor plan appears here once your home is matched to the building’s drawings.'}
          </p>

          {unit && residence && <ResidencePlan unit={unit} />}

          {unit?.floorPlanUrl &&
            !residence &&
            (unit.floorPlanUrl.toLowerCase().endsWith('.pdf') ? (
              <a href={unit.floorPlanUrl} target="_blank" rel="noreferrer" className="fc-btn is-plain fc-residence-doc">
                Open the plan (PDF)
              </a>
            ) : (
              <a href={unit.floorPlanUrl} target="_blank" rel="noreferrer" className="fc-residence-doc">
                <img src={unit.floorPlanUrl} alt={`Plan of residence ${number}`} />
              </a>
            ))}
        </section>

        <BigRow to="/portal/sell-rent" icon={IconTag} tone="gold" title="Sell or rent this home" note="Offer it on the building’s website" />
      </div>
    </div>
  );
}
