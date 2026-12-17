import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import PageHeader from '../PageHeader';
import { SHOW_VOTING } from '../features';
import { BigRow, type RowTone } from '../facade/ui';
import {
  IconBallot,
  IconBuilding,
  IconCalendar,
  IconClipboard,
  IconClock,
  IconDocument,
  IconHammer,
  IconLogout,
  IconPieChart,
  IconTag,
  IconUser,
  IconUsers,
  IconWallet,
  IconWrench,
} from '../../components/Icons';

type Row = { to: string; title: string; note: string; icon: typeof IconBuilding; tone: RowTone };

/** Every section of the portal, under three plain headings. */
const GROUPS: { heading: string; rows: Row[] }[] = [
  {
    heading: 'My home',
    rows: [
      { to: '/portal/residence', title: 'My residence', note: 'Your apartment, its plan and parking', icon: IconBuilding, tone: 'green' },
      { to: '/portal/requests', title: 'Report a problem', note: 'Tell the building team what needs fixing', icon: IconClipboard, tone: 'clay' },
      { to: '/portal/services', title: 'Plumber or electrician', note: 'Ask for help with work inside your home', icon: IconWrench, tone: 'sky' },
      { to: '/portal/sell-rent', title: 'Sell or rent', note: 'Offer your apartment for sale or for rent', icon: IconTag, tone: 'gold' },
    ],
  },
  {
    heading: 'The building',
    rows: [
      { to: '/portal/charges', title: 'Charges', note: 'What you owe this year and what you have paid', icon: IconWallet, tone: 'gold' },
      { to: '/portal/budget', title: 'Budget', note: 'Where the building’s money goes', icon: IconPieChart, tone: 'green' },
      { to: '/portal/projects', title: 'Works', note: 'What has been done, before and after', icon: IconHammer, tone: 'clay' },
      ...(SHOW_VOTING
        ? [{ to: '/portal/voting', title: 'Voting', note: 'Decisions the owners are asked to make', icon: IconBallot, tone: 'sky' } as const]
        : []),
      { to: '/portal/meetings', title: 'Meetings', note: 'Dates, agendas and minutes', icon: IconCalendar, tone: 'gold' },
      { to: '/portal/people', title: 'Who looks after the building', note: 'The team, what they do and their numbers', icon: IconUsers, tone: 'green' },
      { to: '/portal/people/schedule', title: 'Who is on duty', note: 'Who is working now, and until when', icon: IconClock, tone: 'sky' },
      { to: '/portal/documents', title: 'Letters and budget', note: 'Documents from building management', icon: IconDocument, tone: 'stone' },
    ],
  },
  {
    heading: 'My account',
    rows: [{ to: '/portal/profile', title: 'My details and password', note: 'Your name, phone number and password', icon: IconUser, tone: 'stone' }],
  },
];

/** The page behind "Menu" on a phone and "More" on a desktop: every section as a row, and Sign out. */
export default function Menu() {
  const { account, logout } = useAuth();
  const navigate = useNavigate();

  async function signOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="rs-page fc-menu">
      <PageHeader title="Menu" lede="Everything in your portal is listed here." />

      <div className="fc-menu-groups">
        {GROUPS.map((group) => (
          <section key={group.heading} className="fc-menu-group">
            <h2 className="fc-h2">{group.heading}</h2>
            <div className="fc-rows">
              {group.rows.map((row) => (
                <BigRow key={row.to} to={row.to} icon={row.icon} tone={row.tone} title={row.title} note={row.note} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="fc-menu-out">
        {account?.name && <p>You are signed in as {account.name}.</p>}
        <button type="button" className="fc-btn is-plain" onClick={signOut}>
          <IconLogout size={22} />
          Sign out
        </button>
      </div>
    </div>
  );
}
