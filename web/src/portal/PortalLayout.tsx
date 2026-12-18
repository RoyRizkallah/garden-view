import { useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import ChoosePassword from './ChoosePassword';
import { initials } from './names';
import { useActivity } from './useActivity';
import { BAR, DOCK, currentSection, type SectionId } from './facade/nav';
import { useSky } from './facade/useSky';
import {
  IconHome,
  IconWallet,
  IconHammer,
  IconUsers,
  IconDocument,
  IconMenu,
  IconChevronLeft,
} from '../components/Icons';

const ICONS: Record<SectionId, typeof IconHome> = {
  home: IconHome,
  charges: IconWallet,
  works: IconHammer,
  people: IconUsers,
  documents: IconDocument,
  menu: IconMenu,
};

/**
 * The resident portal's frame. One bar at the top, in the colour of the sky at this hour: on a
 * desktop it carries the sections; on a phone a worded Back and the account. A phone also has a
 * bottom bar of four worded items, the last of them the Menu page that lists everything.
 */
export default function PortalLayout() {
  const { account } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { phase } = useSky();
  useActivity(pathname, account?.mustChangePassword === false);

  // a new page starts at the top, like the public site
  useEffect(() => {
    // instant: the page's smooth scrolling would otherwise glide up through the old position
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  /** the page before, or Home when the portal was opened straight on this page */
  function goBack() {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/portal');
  }

  // signed in with a temporary password: the resident chooses their own before the portal opens
  if (account?.mustChangePassword) return <ChoosePassword />;

  const onBar = currentSection(pathname, BAR);
  const onDock = currentSection(pathname, DOCK);
  const atHome = onBar === 'home';

  return (
    <div className={`rs-shell fc is-${phase}`}>
      <header className={`fc-top${atHome ? '' : ' has-back'}`}>
        <div className="fc-top-in">
          {!atHome && (
            <button type="button" className="fc-back" onClick={goBack}>
              <IconChevronLeft size={20} />
              Back
            </button>
          )}
          <Link to="/" className="fc-brand" aria-label="Garden View, the main website">
            <img src="/images/logo-icon-128.png" alt="" width={38} height={31} decoding="async" />
            <span className="fc-brand-name">Garden View</span>
          </Link>
          <nav className="fc-nav" aria-label="Sections">
            {BAR.map((item) => (
              <Link
                key={item.id}
                to={item.to}
                className={onBar === item.id ? 'is-current' : undefined}
                aria-current={onBar === item.id ? 'page' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Link to="/portal/profile" className="fc-account">
            <span className="fc-account-initials" aria-hidden="true">
              {initials(account?.name)}
            </span>
            My account
          </Link>
        </div>
      </header>

      <main className="fc-main">
        <Outlet />
      </main>

      <nav className="fc-dock" aria-label="Sections">
        {DOCK.map((item) => {
          const DockIcon = ICONS[item.id];
          return (
            <Link
              key={item.id}
              to={item.to}
              className={onDock === item.id ? 'is-current' : undefined}
              aria-current={onDock === item.id ? 'page' : undefined}
            >
              <DockIcon size={26} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
