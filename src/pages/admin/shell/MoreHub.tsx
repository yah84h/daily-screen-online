import { Link } from 'react-router-dom';
import { ChevronLeft, CircleHelp, Compass } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { SIMPLE_PATH } from '@/lib/simpleMode';
import { useAdmin, type Tab } from '../store';
import { moreGroups, type MoreItem } from '../navigation';

/**
 * «المزيد»: less frequent tasks in plainly labeled groups. Rows only navigate (a page, a route,
 * or a section of «الشاشة») or open the tour; none of them saves, publishes or sends a command.
 */
export function MoreHub({
  onOpen,
  onTour,
}: {
  onOpen: (tab: Tab, anchor?: string) => void;
  onTour: () => void;
}) {
  const { permissions } = useAuth();
  const { data } = useAdmin();
  const visible = (item: MoreItem) =>
    (!item.admin || permissions.admin) && (!item.news || permissions.news);
  const row = (item: MoreItem) => {
    const Icon = item.icon;
    const body = (
      <>
        <span className="ds-list-icon" aria-hidden="true">
          <Icon size={21} />
        </span>
        <span className="ds-list-text">
          <b>{item.title}</b>
          <small>{item.hint}</small>
        </span>
        {item.badge === 'schedule' && !!data?.schedule.length && <em>{data.schedule.length}</em>}
        <ChevronLeft size={18} aria-hidden="true" />
      </>
    );
    return (
      <li key={item.key}>
        {item.href ? (
          item.href === '/news' || item.href === SIMPLE_PATH ? (
            <Link to={item.href}>{body}</Link>
          ) : (
            <a href={item.href}>{body}</a>
          )
        ) : (
          <button type="button" onClick={() => onOpen(item.tab!, item.anchor)}>
            {body}
          </button>
        )}
      </li>
    );
  };
  return (
    <div className="ds-more cs-more">
      {moreGroups.map((group) => {
        const items = group.items.filter(visible);
        if (!items.length) return null;
        const id = 'more-' + group.items[0].key;
        return (
          <section className="cs-more-group" key={group.title} aria-labelledby={id}>
            <h2 id={id}>{group.title}</h2>
            <ul className="ds-list">{items.map(row)}</ul>
          </section>
        );
      })}
      <section className="cs-more-group" aria-labelledby="more-help">
        <h2 id="more-help">المساعدة</h2>
        <ul className="ds-list" aria-label="المساعدة">
          <li>
            <button type="button" onClick={onTour}>
              <span className="ds-list-icon" aria-hidden="true">
                <Compass size={21} />
              </span>
              <span className="ds-list-text">
                <b>الجولة التعريفية</b>
                <small>تعرّف على اليوم والنشر والعروض والشاشة من جديد</small>
              </span>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
          </li>
          <li className="cs-more-note">
            <span className="ds-list-icon" aria-hidden="true">
              <CircleHelp size={21} />
            </span>
            <span className="ds-list-text">
              <b>شرح كل صفحة والتدريب عليها</b>
              <small>
                في أعلى كل صفحة زر «تعرّف على هذه الصفحة» مع مساحة تدريب لا تغيّر شيئًا.
              </small>
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
