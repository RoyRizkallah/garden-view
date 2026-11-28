import { useEffect, useMemo, useState } from 'react';
import { api, type Project } from '../api';
import { usd, shortDate } from '../format';
import PageHeader from '../PageHeader';
import WorksShowcase from '../WorksShowcase';
import { StatusTag, type TagTone } from '../facade/ui';
import { IconCheck } from '../../components/Icons';

const FILTERS = ['All', 'Planning', 'In progress', 'Complete'] as const;
type Filter = (typeof FILTERS)[number];
type Stage = Exclude<Filter, 'All'>;
const STAGE_TONE: Record<Stage, TagTone> = { Planning: 'none', 'In progress': 'part', Complete: 'paid' };

function stageOf(project: Project): Stage {
  if (project.progressPct >= 100) return 'Complete';
  if (project.progressPct <= 0) return 'Planning';
  return 'In progress';
}

/**
 * Works: what has been done on the building, before and after, and what is planned or underway.
 * Two worded buttons at the top choose which of the two lists is shown, so neither sits a long
 * scroll below the other on a phone.
 */
export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('All');
  const [view, setView] = useState<'done' | 'planned'>('done');

  useEffect(() => {
    api
      .get<{ projects: Project[] }>('/resident/projects')
      .then((res) => setProjects(res.projects))
      .catch((err) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const list = projects ?? [];
    if (filter === 'All') return list;
    return list.filter((project) => stageOf(project) === filter);
  }, [projects, filter]);

  return (
    <div className="rs-page">
      <PageHeader title="Works on the building" lede="What has been done this year, before and after, and what is planned." />

      <div className="fc-choice fc-works-choice" role="group" aria-label="Which works to show">
        <button type="button" className={view === 'done' ? 'is-on' : undefined} aria-pressed={view === 'done'} onClick={() => setView('done')}>
          Works done
        </button>
        <button type="button" className={view === 'planned' ? 'is-on' : undefined} aria-pressed={view === 'planned'} onClick={() => setView('planned')}>
          Planned and underway
        </button>
      </div>

      {view === 'done' && <WorksShowcase />}

      <section aria-labelledby="planned-title" hidden={view !== 'planned'}>
        <h2 id="planned-title" className="fc-h2">
          Planned and underway
        </h2>

        {error && (
          <p className="fc-alert" role="alert">
            {error}
          </p>
        )}

        {!projects && !error && <p className="fc-note">Reading the works…</p>}

        {projects && projects.length === 0 && (
          <div className="fc-empty">
            <h2>Nothing planned or underway right now</h2>
            <p>New works appear here with their progress, budget and expected completion, so you can follow them from start to finish.</p>
          </div>
        )}

        {projects && projects.length > 0 && (
          <>
            <div className="fc-choice" role="group" aria-label="Which stage to show">
              {FILTERS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={filter === option ? 'is-on' : undefined}
                  aria-pressed={filter === option}
                  onClick={() => setFilter(option)}
                >
                  {option}
                </button>
              ))}
            </div>

            {filtered.length === 0 && <p className="fc-note">No works at this stage.</p>}

            <div className="fc-work-list">
              {filtered.map((project) => {
                const milestones = project.milestones ?? [];
                const done = milestones.filter((milestone) => milestone.done).length;
                const currentId = milestones.find((milestone) => !milestone.done)?.id;
                const stage = stageOf(project);
                const percent = Math.min(100, Math.max(0, project.progressPct));

                return (
                  <article key={project.id} className="fc-work">
                    <header className="fc-project-head">
                      <div>
                        <h3>{project.title}</h3>
                        <p className="fc-work-place">{project.category}</p>
                      </div>
                      <StatusTag tone={STAGE_TONE[stage]} label={stage} />
                    </header>

                    {project.description && <p className="fc-work-summary">{project.description}</p>}

                    <div className="fc-project-progress">
                      <div
                        className="fc-progress is-on-paper"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent}
                        aria-label="Progress"
                      >
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <p>{percent}% done</p>
                    </div>

                    <dl className="fc-facts">
                      <div>
                        <dt>Started</dt>
                        <dd>{project.startDate ? shortDate(project.startDate) : 'Not yet'}</dd>
                      </div>
                      <div>
                        <dt>Expected to finish</dt>
                        <dd>{project.eta ? shortDate(project.eta) : 'To be confirmed'}</dd>
                      </div>
                      {project.budget != null && (
                        <div>
                          <dt>Budget</dt>
                          <dd>{usd.format(project.budget)}</dd>
                        </div>
                      )}
                      {project.contractor && (
                        <div>
                          <dt>Contractor</dt>
                          <dd>{project.contractor}</dd>
                        </div>
                      )}
                    </dl>

                    {milestones.length > 0 && (
                      <>
                        <p className="fc-steps-title">
                          {done} of {milestones.length} steps done
                        </p>
                        <ol className="fc-steps">
                          {milestones.map((milestone, index) => (
                            <li
                              key={milestone.id}
                              className={milestone.done ? 'is-done' : milestone.id === currentId ? 'is-current' : undefined}
                            >
                              <span className="fc-step-mark" aria-hidden="true">
                                {milestone.done ? <IconCheck size={16} /> : index + 1}
                              </span>
                              <span className="fc-step-text">
                                <strong>{milestone.title}</strong>
                                <span>
                                  {milestone.done
                                    ? `Done${milestone.completedAt ? ` on ${shortDate(milestone.completedAt)}` : ''}`
                                    : milestone.id === currentId
                                      ? 'In progress'
                                      : 'Not started'}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ol>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
