import { NavLink } from 'react-router-dom';
import PageHeader from './PageHeader';
import { MANAGER, CHAIRMAN } from './staffSchedule';
import { IconPhone } from '../components/Icons';

/** Our People's two pages, the tree and the schedule */
const PEOPLE_PAGES = [
  { to: '/portal/people', label: 'Garden Tree' },
  { to: '/portal/people/schedule', label: 'Schedule' },
];

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** The header both Our People pages share: their title, a switch between them, and the manager's number. */
export default function PeopleHeader({ title, lede }: { title: string; lede: string }) {
  const callPerson = MANAGER ?? CHAIRMAN;
  return (
    <PageHeader
      title={title}
      lede={lede}
      actions={
        <>
          <nav className="fc-switch" aria-label="Our people">
            {PEOPLE_PAGES.map((page) => (
              <NavLink key={page.to} to={page.to} end>
                {page.label}
              </NavLink>
            ))}
          </nav>
          <a className="fc-pill" href={tel(callPerson.phone)}>
            <IconPhone size={20} />
            Call the manager
          </a>
        </>
      }
    />
  );
}
