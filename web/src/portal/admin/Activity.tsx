import { Fragment, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import {
  GROUPS,
  STATUS,
  buckets,
  changeWords,
  groupsOf,
  lastVisitWords,
  pagesOf,
  scaleTop,
  share,
  sortHomes,
  statusOf,
  summary,
  timeOf,
  timeWords,
  type Column,
  type HomeActivity,
  type SortKey,
  type Status,
} from '../activityWords';
import { IconChevronRight, IconSearch } from '../../components/Icons';
import '../../styles/admin-activity.css';

type Activity = {
  since: string;
  until: string;
  countingFrom: string | null;
  before: { visited: number; seconds: number } | null;
  homes: HomeActivity[];
};
type Order = { key: SortKey; way: 'up' | 'down' };

const PERIODS = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 365, label: '12 months' },
];
const ORDERS: { key: SortKey; label: string }[] = [
  { key: 'time', label: 'Time' },
  { key: 'days', label: 'Days' },
  { key: 'last', label: 'Last visit' },
  { key: 'home', label: 'Home' },
];
const FILTERS: ('all' | Status)[] = ['all', 'active', 'away', 'never'];

const longDay = (day: string) => new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const homesWords = (count: number) => `${count} ${count === 1 ? 'home' : 'homes'}`;
const daysOf = (home: HomeActivity) => Object.keys(home.byDay).length;

/**
 * Columns over time. Pointing at a column (or touching it) says its day and figures on the line
 * above; otherwise that line names the highest one. The same figures are there as a hidden table.
 */
function Columns({ columns, of, caption, scale = false }: { columns: Column[]; of: 'homes' | 'seconds'; caption: string; scale?: boolean }) {
  const [at, setAt] = useState<string | null>(null);
  const highest = columns.reduce((best, column) => (column[of] > best[of] ? column : best), columns[0]);
  const shown = columns.find((column) => column.key === at) ?? highest;
  const top = scale ? scaleTop(highest[of]) : Math.max(1, highest[of]);
  const every = Math.ceil(columns.length / 6);
  const words = (column: Column) => (of === 'homes' ? `${homesWords(column.homes)}, ${timeWords(column.seconds)}` : timeWords(column.seconds));

  return (
    <div className={`ac-chart${scale ? ' has-scale' : ''}`}>
      <p className="ac-readout" aria-hidden="true">
        {shown[of] > 0 && (
          <>
            <strong>{words(shown)}</strong> {shown.key.length === 7 ? 'in' : 'on'} {shown.name}
            {at ? '' : ', the highest'}
          </>
        )}
      </p>
      <div className="ac-plot" aria-hidden="true" onPointerLeave={() => setAt(null)}>
        {scale && [top, top / 2, 0].map((line) => <span key={line} className="ac-line" style={{ bottom: `${(line / top) * 100}%` }} data-value={line} />)}
        {columns.map((column, index) => (
          <span
            key={column.key}
            className={`ac-column${column.key === at ? ' is-at' : ''}${columns.length > 20 && (index / every) % 2 === 1 ? ' is-between' : ''}`}
            onPointerEnter={() => setAt(column.key)}
            onClick={() => setAt(column.key)}
            data-label={index % every === 0 ? column.short : undefined}
          >
            {column[of] > 0 && <span style={{ height: `${(column[of] / top) * 100}%` }} />}
          </span>
        ))}
      </div>
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <tbody>
            {columns.map((column) => (
              <tr key={column.key}>
                <th scope="row">{column.name}</th>
                <td>{words(column)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** what opens under a resident: every page, and their time over the period */
function Detail({ home, activity, byMonth }: { home: HomeActivity; activity: Activity; byMonth: boolean }) {
  const time = timeOf(home);
  if (time === 0) {
    return (
      <p className="ac-nothing">
        {home.lastVisit || home.lastSignIn ? 'No visit in this period.' : home.hasAccess ? 'This home has not signed in yet.' : 'This home has no sign-in yet.'}
      </p>
    );
  }
  return (
    <div className="ac-detail">
      <div>
        <h3>Time by page</h3>
        <table className="ac-mini">
          <tbody>
            {pagesOf(home.pages).map((page) => (
              <tr key={page.key}>
                <th scope="row">
                  <span className={`ac-swatch is-${page.group}`} aria-hidden="true" />
                  {page.label}
                </th>
                <td>{timeWords(page.seconds)}</td>
                <td>{share(page.seconds, time)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <h3>Time by {byMonth ? 'month' : 'day'}</h3>
        <Columns columns={buckets([home], activity.since, activity.until)} of="seconds" caption={`Time spent by ${home.name}`} />
      </div>
    </div>
  );
}

/**
 * Where residents spend their time on the portal: the period's figures against the one before,
 * homes that visited over time, the pages most used, and a table of every home that can be
 * searched, filtered and sorted. Pressing a home shows its pages and days.
 */
export default function ActivityPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<{ days: number; activity: Activity } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState<Order>({ key: 'time', way: 'down' });
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    api
      .get<Activity>(`/admin/activity?days=${days}`)
      .then((activity) => {
        if (stale) return;
        setData({ days, activity });
        setError(null);
      })
      .catch((err) => !stale && setError(err.message));
    return () => {
      stale = true;
    };
  }, [days]);

  const activity = data?.activity ?? null;
  const figures = useMemo(() => {
    if (!activity) return null;
    const now = new Date();
    const homes = activity.homes.map((home) => ({ ...home, status: statusOf(home, now) }));
    return { now, homes, all: summary(homes), columns: buckets(homes, activity.since, activity.until) };
  }, [activity]);

  const listed = useMemo(() => {
    if (!figures) return [];
    const asked = search.trim().toLowerCase();
    const kept = figures.homes.filter(
      (home) => (filter === 'all' || home.status === filter) && (!asked || `${home.number} ${home.name}`.toLowerCase().includes(asked)),
    );
    return sortHomes(kept, order.key, order.way) as typeof kept;
  }, [figures, filter, search, order]);

  const sortBy = (key: SortKey) =>
    setOrder((now) => (now.key === key ? { key, way: now.way === 'down' ? 'up' : 'down' } : { key, way: key === 'home' ? 'up' : 'down' }));

  const heading = (key: SortKey, label: string, className?: string) => (
    <th scope="col" className={className} aria-sort={order.key === key ? (order.way === 'up' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => sortBy(key)}>
        {label}
        <span className="ac-arrow" aria-hidden="true">
          {order.key === key ? (order.way === 'up' ? '▲' : '▼') : ''}
        </span>
      </button>
    </th>
  );

  const byMonth = days === 365;
  const from = activity?.countingFrom ?? null;

  return (
    <div className="portal-page ac-page">
      <header className="ac-top">
        <div>
          <h1>Resident activity</h1>
          <p>
            {activity ? `${longDay(activity.since)} to ${longDay(activity.until)}` : 'Loading'}
            {activity && from && from > activity.since ? `. Counting began on ${longDay(from)}.` : ''}
          </p>
        </div>
        <div className="ac-switch" role="group" aria-label="Period">
          {PERIODS.map((period) => (
            <button key={period.days} type="button" aria-pressed={days === period.days} onClick={() => setDays(period.days)}>
              {period.label}
            </button>
          ))}
        </div>
      </header>

      {error && <div className="note-card">{error}</div>}

      {activity && figures && (
        <div className={`ac-board${data?.days !== days ? ' is-loading' : ''}`}>
          <dl className="ac-figures">
            <div>
              <dt>Homes that visited</dt>
              <dd>
                {figures.all.visited}
                <small> of {figures.all.homes}</small>
              </dd>
              <dd className="ac-sub">
                {changeWords(figures.all.visited, activity.before?.visited ?? null, String) ?? `${share(figures.all.visited, figures.all.homes)} of the building`}
              </dd>
            </div>
            <div>
              <dt>Average per home</dt>
              <dd>{timeWords(figures.all.average)}</dd>
              <dd className="ac-sub">Among homes that visited</dd>
            </div>
            <div>
              <dt>Total time</dt>
              <dd>{timeWords(figures.all.seconds)}</dd>
              <dd className="ac-sub">{changeWords(figures.all.seconds, activity.before?.seconds ?? null, timeWords, 'less') ?? 'With a page open on screen'}</dd>
            </div>
            <div>
              <dt>Never signed in</dt>
              <dd>
                {figures.homes.filter((home) => home.status === 'never').length}
                <small> of {figures.all.homes}</small>
              </dd>
              <dd className="ac-sub">Since the site opened</dd>
            </div>
          </dl>

          {figures.all.visited === 0 ? (
            <p className="ac-card ac-nothing">
              {from ? 'No resident visited in this period.' : 'Nothing is counted yet. It starts with the next resident who opens the site.'}
            </p>
          ) : (
            <div className="ac-pair">
              <section className="ac-card" aria-labelledby="ac-visits">
                <h2 id="ac-visits">Homes that visited, by {byMonth ? 'month' : 'day'}</h2>
                <Columns columns={figures.columns} of="homes" caption="Homes that visited, and the time they spent" scale />
              </section>

              <section className="ac-card" aria-labelledby="ac-pages">
                <h2 id="ac-pages">Time by page</h2>
                <ul className="ac-pages">
                  {pagesOf(figures.all.pages).map((page, _, pages) => (
                    <li key={page.key} title={timeWords(page.seconds)}>
                      <span>{page.label}</span>
                      <span className="ac-track">
                        <span className={`is-${page.group}`} style={{ width: `${(page.seconds / pages[0].seconds) * 100}%` }} />
                      </span>
                      <span>{share(page.seconds, figures.all.seconds)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          <section className="ac-card ac-homes" aria-labelledby="ac-residents">
            <div className="ac-tools">
              <h2 id="ac-residents">Residents</h2>
              <label className="ac-search">
                <IconSearch size={17} />
                <input type="search" placeholder="Search a home or a name" aria-label="Search a home or a name" value={search} onChange={(event) => setSearch(event.target.value)} />
              </label>
            </div>
            <div className="ac-tabs" role="group" aria-label="Show">
              {FILTERS.map((item) => (
                <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}>
                  {item === 'all' ? 'All homes' : STATUS[item]}
                  <span>{item === 'all' ? figures.homes.length : figures.homes.filter((home) => home.status === item).length}</span>
                </button>
              ))}
            </div>
            <div className="ac-under">
              <ul className="ac-legend" aria-label="Colours of the pages">
                {GROUPS.map((group) => (
                  <li key={group.key}>
                    <span className={`ac-swatch is-${group.key}`} aria-hidden="true" />
                    {group.label}
                  </li>
                ))}
              </ul>
              <label className="ac-order">
                Sort by
                <select value={order.key} onChange={(event) => setOrder({ key: event.target.value as SortKey, way: event.target.value === 'home' ? 'up' : 'down' })}>
                  {ORDERS.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {listed.length === 0 ? (
              <p className="ac-nothing">No home matches.</p>
            ) : (
              <table className="ac-table">
                <thead>
                  <tr>
                    {heading('home', 'Home')}
                    <th scope="col">Status</th>
                    <th scope="col">Where the time goes</th>
                    {heading('time', 'Time', 'is-number')}
                    {heading('days', 'Days', 'is-number')}
                    {heading('last', 'Last visit', 'is-number')}
                    <th scope="col">
                      <span className="sr-only">Details</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {listed.map((home) => {
                    const time = timeOf(home);
                    const isOpen = open === home.unitId;
                    const most = Math.max(...figures.homes.map(timeOf), 1);
                    return (
                      <Fragment key={home.unitId}>
                        <tr className={`ac-home${isOpen ? ' is-open' : ''}`} onClick={() => setOpen(isOpen ? null : home.unitId)}>
                          <th scope="row" className="ac-who">
                            <strong>{home.number}</strong>
                            <span>{home.name}</span>
                          </th>
                          <td className="ac-status">
                            <span className={`ac-state is-${home.status}`}>{home.hasAccess ? STATUS[home.status] : 'No access yet'}</span>
                          </td>
                          <td className="ac-where">
                            <span className="ac-parts" style={{ width: `${(time / most) * 100}%` }}>
                              {groupsOf(home.pages).map((group) => (
                                <span key={group.key} className={`is-${group.key}`} style={{ flexGrow: group.seconds }} title={`${group.label}: ${timeWords(group.seconds)}`} />
                              ))}
                            </span>
                          </td>
                          <td className="ac-time is-number">{time > 0 ? timeWords(time) : <span className="ac-none">None</span>}</td>
                          <td className="ac-days is-number" data-unit={daysOf(home) === 1 ? 'day' : 'days'}>
                            {daysOf(home) || ''}
                          </td>
                          <td className="ac-last is-number">{home.lastVisit ? lastVisitWords(home.lastVisit, figures.now) : ''}</td>
                          <td className="ac-more">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-label={`Details of ${home.number}, ${home.name}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                setOpen(isOpen ? null : home.unitId);
                              }}
                            >
                              <IconChevronRight size={17} />
                            </button>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="ac-opened">
                            <td colSpan={7}>
                              <Detail home={home} activity={activity} byMonth={byMonth} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
