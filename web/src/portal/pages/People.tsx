import { TEAM_GROUPS } from '../people';
import { initials } from '../names';
import PeopleHeader from '../PeopleHeader';
import { BigRow, StatusTag } from '../facade/ui';
import { IconClock, IconConcierge, IconPhone, IconShield, IconSparkle, IconUser } from '../../components/Icons';
import { isOnDuty, useBeirutNow } from '../shifts';
import { ASSISTANT, CHAIRMAN, MANAGER, byPost, onDutyCount, type PersonLike } from '../staffSchedule';

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

const GROUP_ICON: Record<string, typeof IconShield> = {
  Security: IconShield,
  Cleaning: IconSparkle,
  Concierge: IconConcierge,
};

type PersonProps = {
  name?: string;
  /** what they do, or where they are posted */
  role?: string;
  hours?: string;
  phone?: string;
  photo?: string;
  onDuty: boolean;
  lead?: boolean;
};

/**
 * One person: their face or initials, their name, what they do and when, whether they are working
 * now (in words), and a Call button when the directory has their number.
 */
function Person({ name, role, hours, phone, photo, onDuty, lead = false }: PersonProps) {
  return (
    <li className={`fc-person${lead ? ' is-lead' : ''}`}>
      <span className="fc-person-face" aria-hidden="true">
        {photo ? <img src={photo} alt="" width={128} height={128} loading="lazy" /> : name ? initials(name) : <IconUser size={22} />}
      </span>
      <span className="fc-person-text">
        <strong>{name ?? 'Name to come'}</strong>
        {role && <span>{role}</span>}
        {hours && <span>{hours}</span>}
        {phone && <span className="fc-person-number">{phone}</span>}
        {onDuty && <StatusTag tone="paid" label="On duty now" />}
      </span>
      {phone && (
        <a className="fc-call" href={tel(phone)} aria-label={`Call ${name ?? 'this number'}`}>
          <IconPhone size={20} />
          Call
        </a>
      )}
    </li>
  );
}

const officer = (person: PersonLike, now: number): PersonProps => ({
  name: person.name,
  role: person.role,
  hours: person.hours ? `In the office ${person.hours}` : undefined,
  phone: person.phone,
  photo: person.photo,
  onDuty: isOnDuty(person.hours, now),
});

/**
 * Our People, the Garden Tree: who looks after the building, as a tree. The chairman at the top
 * under the olive's crown, the manager and the coordinator on the first branch, and the teams on
 * the ground (security post by post, cleaning, concierge) on the second. On a desktop the trunk
 * and branches are drawn between them; on a phone it is one list, top to bottom.
 */
export default function People() {
  // who is working now (Beirut time); the day's full schedule is its own page
  const now = useBeirutNow();
  const working = onDutyCount(now);

  return (
    <div className="rs-page">
      <PeopleHeader title="Who looks after the building" lede="The people who run Garden View, and how to reach them." />

      <BigRow
        to="/portal/people/schedule"
        icon={IconClock}
        tone="sky"
        title={working === 0 ? 'No one is on duty right now' : `${working} ${working === 1 ? 'person is' : 'people are'} on duty now`}
        note="See who, and until when"
      />

      <div className="fc-tree">
        <svg className="fc-tree-crown" viewBox="0 0 620 220" aria-hidden="true">
          <ellipse className="fc-f-leaf-1" cx="150" cy="130" rx="140" ry="80" />
          <ellipse className="fc-f-leaf-2" cx="470" cy="128" rx="142" ry="82" />
          <ellipse className="fc-f-leaf-3" cx="310" cy="92" rx="190" ry="88" />
          <ellipse className="fc-f-leaf-4" cx="250" cy="150" rx="150" ry="62" />
          <ellipse className="fc-f-leaf-light" cx="350" cy="54" rx="90" ry="34" />
        </svg>

        <section className="fc-tree-level is-top" aria-label="The chairman">
          <ul className="fc-people">
            <Person {...officer(CHAIRMAN, now)} onDuty={false} lead />
          </ul>
        </section>

        <section className="fc-tree-level is-pair" aria-label="The office">
          <ul className="fc-people">
            {MANAGER && <Person {...officer(MANAGER, now)} />}
            {ASSISTANT && <Person {...officer(ASSISTANT, now)} />}
          </ul>
        </section>

        <div className="fc-tree-level is-teams">
          {TEAM_GROUPS.map((group) => {
            const GroupIcon = GROUP_ICON[group.role] ?? IconUser;
            const count = group.members.length;
            const posts = byPost(group.members);
            return (
              <section key={group.role} className={`fc-team${posts.length > 1 ? ' has-posts' : ''}`} aria-labelledby={`team-${group.role}`}>
                <h2 id={`team-${group.role}`} className="fc-team-name">
                  <span className="fc-team-icon" aria-hidden="true">
                    <GroupIcon size={22} />
                  </span>
                  {group.role}
                  <span className="fc-team-count">
                    {count} {count === 1 ? group.singular : group.plural}
                  </span>
                </h2>
                <div className="fc-team-posts">
                  {posts.map(({ post, members }) => (
                    <div key={post} className="fc-team-post">
                      {post && <h3>{post}</h3>}
                      <ul className="fc-people">
                        {members.map((member, index) => (
                          <Person
                            key={`${post}-${index}`}
                            name={member.name}
                            hours={member.shift}
                            phone={member.phone}
                            photo={member.photo}
                            onDuty={isOnDuty(member.shift, now)}
                          />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
