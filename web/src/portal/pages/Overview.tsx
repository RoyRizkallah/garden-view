import { useEffect, useMemo, useState } from 'react';
import { api, type DueBalance, type HomeCharges, type Overview as OverviewData, type ResidentCharges, type ResidentMeeting, type Statement } from '../api';
import { useAuth } from '../AuthContext';
import { greetingName } from '../names';
import { SHOW_VOTING } from '../features';
import { dayMonth, closesIn } from '../format';
import { matchResidence } from '../../data/useUnitPlan';
import { chargesCard } from '../facade/chargesCard';
import Facade from '../facade/Facade';
import Sky from '../facade/Sky';
import { useSky } from '../facade/useSky';
import { BigRow, MainCard, type RowTone } from '../facade/ui';
import { useBeirutNow } from '../shifts';
import { onDutyCount } from '../staffSchedule';
import {
  IconBallot,
  IconCalendar,
  IconClipboard,
  IconClock,
  IconDocument,
  IconHammer,
  IconTag,
  IconWrench,
} from '../../components/Icons';

const BEIRUT = 'Asia/Beirut';
const REQUEST_STATUS = { OPEN: 'Received', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved' } as const;
const LISTING_STATUS = {
  PENDING: 'Waiting for review',
  REVIEWING: 'Under review',
  APPROVED: 'Live on the website',
} as const;

type ForYou = { key: string; to: string; icon: typeof IconBallot; tone: RowTone; title: string; note: string };

/**
 * Home: the resident's building at this hour with their home marked, what is left to pay, and
 * five plain choices. Anything waiting for them (a vote, a meeting, a request under way) is
 * listed first, only when there is something.
 */
export default function Overview() {
  const { account } = useAuth();
  const { phase } = useSky();
  const now = useBeirutNow();
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  // the home's charges for the year (undefined while loading, null when not published, 'failed' when they could not be read)
  const [homeCharges, setHomeCharges] = useState<HomeCharges | 'failed' | null | undefined>(undefined);
  const [statement, setStatement] = useState<Statement | null>(null);
  const [balance, setBalance] = useState<DueBalance | null>(null);
  const [meetings, setMeetings] = useState<ResidentMeeting[]>([]);

  useEffect(() => {
    api
      .get<OverviewData>('/resident/overview')
      .then(setData)
      .catch((err) => setError(err.message));
    api
      .get<ResidentCharges>('/resident/installments')
      .then((res) => {
        setHomeCharges(res.charges);
        setStatement(res.statement);
        setBalance(res.balance);
      })
      .catch(() => setHomeCharges('failed'));
    api
      .get<{ meetings: ResidentMeeting[] }>('/resident/meetings')
      .then((res) => setMeetings(res.meetings))
      .catch(() => setMeetings([]));
  }, []);

  const residence = useMemo(
    () => matchResidence(account?.unit?.block, account?.unit?.number),
    [account?.unit?.block, account?.unit?.number],
  );
  const home = residence ? { block: residence.block, stack: residence.stack, floors: residence.floors } : null;
  const label = residence ? `${residence.apartment}, your home` : undefined;

  const name = greetingName(account?.name);
  const hello = now < 12 * 60 ? 'Good morning' : now < 18 * 60 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: BEIRUT });

  const card = chargesCard(homeCharges, statement, new Date().getFullYear(), balance);
  const working = onDutyCount(now);

  const forYou: ForYou[] = [];
  if (data && SHOW_VOTING) {
    for (const vote of data.awaitingVotes) {
      forYou.push({
        key: `vote-${vote.id}`,
        to: '/portal/voting',
        icon: IconBallot,
        tone: 'gold',
        title: vote.title,
        note: `Your vote is needed. ${closesIn(vote.closesAt)}.`,
      });
    }
    const moreVotes = data.awaitingVotesCount - data.awaitingVotes.length;
    if (moreVotes > 0) {
      forYou.push({
        key: 'votes-more',
        to: '/portal/voting',
        icon: IconBallot,
        tone: 'gold',
        title: `${moreVotes} more to vote on`,
        note: 'Decisions the owners are asked to make',
      });
    }
  }
  const nextMeeting = meetings
    .filter((meeting) => meeting.status === 'SCHEDULED' && new Date(meeting.startsAt).getTime() >= Date.now())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
  if (nextMeeting) {
    const when = new Date(nextMeeting.startsAt);
    forYou.push({
      key: `meeting-${nextMeeting.id}`,
      to: '/portal/meetings',
      icon: IconCalendar,
      tone: 'sky',
      title: nextMeeting.title,
      note: `${when.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: BEIRUT })} at ${when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: BEIRUT })}`,
    });
  }
  if (data) {
    for (const request of data.activeRequests) {
      forYou.push({
        key: `request-${request.id}`,
        to: '/portal/requests',
        icon: IconClipboard,
        tone: 'clay',
        title: `${request.category} ${request.type === 'RENOVATION' ? 'renovation' : 'request'}`,
        note: `${REQUEST_STATUS[request.status]}, updated ${dayMonth(request.updatedAt)}`,
      });
    }
    if (data.listing) {
      forYou.push({
        key: 'listing',
        to: '/portal/sell-rent',
        icon: IconTag,
        tone: 'green',
        title: `Your home ${data.listing.type === 'SALE' ? 'for sale' : 'for rent'}`,
        note: LISTING_STATUS[data.listing.status],
      });
    }
  }

  return (
    <div className="rs-page fc-home">
      <Sky phase={phase} className="fc-home-sky">
        <div className="fc-home-hello">
          <p className="fc-home-date">{today}</p>
          <h1>
            {hello}
            {name ? `, ${name}` : ''}
          </h1>
        </div>
        {/* a phone shows the resident's own block close up; a desktop has room for the whole building */}
        <div className="fc-home-picture is-close">
          <Facade phase={phase} home={home} focus={residence?.block ?? 'all'} label={label} />
        </div>
        <div className="fc-home-picture is-whole">
          <Facade phase={phase} home={home} label={label} />
        </div>
      </Sky>

      <div className="fc-home-sheet">
        <MainCard
          label={card.label}
          figure={card.inWords ? <span className="fc-maincard-words">{card.figure}</span> : card.figure}
          note={card.note}
          action={{ to: '/portal/charges', label: 'See my charges' }}
        />

        {error && (
          <p className="fc-alert" role="alert">
            {error}
          </p>
        )}

        {forYou.length > 0 && (
          <section aria-labelledby="for-you">
            <h2 id="for-you" className="fc-h2">
              For you
            </h2>
            <div className="fc-rows">
              {forYou.map((item) => (
                <BigRow key={item.key} to={item.to} icon={item.icon} tone={item.tone} title={item.title} note={item.note} />
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="to-do">
          <h2 id="to-do" className="fc-h2">
            What would you like to do?
          </h2>
          <div className="fc-rows">
            <BigRow to="/portal/projects" icon={IconHammer} tone="green" title="Works on the building" note="What has been done, before and after" />
            <BigRow
              to="/portal/people/schedule"
              icon={IconClock}
              tone="sky"
              title="Who is on duty"
              note={working === 0 ? 'No one is on duty right now' : `${working} ${working === 1 ? 'person is' : 'people are'} working now`}
            />
            <BigRow to="/portal/requests" icon={IconClipboard} tone="clay" title="Report a problem" note="Tell the building team what needs fixing" />
            <BigRow to="/portal/services" icon={IconWrench} tone="gold" title="Plumber or electrician" note="For work inside your home" />
            <BigRow to="/portal/documents" icon={IconDocument} tone="stone" title="Letters and budget" note="Documents from building management" />
          </div>
        </section>
      </div>
    </div>
  );
}
