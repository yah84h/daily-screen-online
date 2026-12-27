import { Link } from 'react-router-dom';
import { ChevronLeft, Compass, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { postTitle } from '@/lib/exam';
import { SIMPLE_PATH } from '@/lib/simpleMode';
import { onlineCount } from '../shell/TargetBar';
import { moreGroups, type MoreItem } from '../navigation';
import { useAdmin } from '../store';
import { useRoom } from './context';
import { MiniTv } from './Tv';
import { appointments, count, devicesOnline, shortDate } from './words';

/** «المزيد»: less frequent pages, each saying what is going on inside it right now. */
export function More() {
  const { permissions } = useAuth();
  const { data } = useAdmin();
  const { go, startTour, openWelcome } = useRoom();
  if (!data) return null;
  const next = data.schedule[0];
  const online = onlineCount(data.devices);
  const facts: Record<string, string> = {
    schedule: next
      ? `${appointments(data.schedule.length)} · أقربها ${shortDate(next.publish_at)}`
      : 'لا مواعيد. جدول رسالة ليوم قادم',
    history: data.history.length
      ? `${count(data.history.length, ['منشور واحد', 'منشوران', 'منشورات', 'منشورًا'])} يمكنك استعادتها`
      : 'يبدأ السجل مع أول نشر',
    devices: data.devices.length
      ? online
        ? devicesOnline(online)
        : 'التلفاز غير متصل الآن'
      : 'لم يُربط تلفاز بعد',
    screens: count(data.screens.length, ['شاشة واحدة', 'شاشتان', 'شاشات', 'شاشة']),
  };
  const visible = (item: MoreItem) =>
    (!item.admin || permissions.admin) && (!item.news || permissions.news);
  const tile = (item: MoreItem) => {
    const Icon = item.icon;
    const face = (
      <>
        <Icon size={22} aria-hidden="true" />
        <span>
          <b>{item.title}</b>
          <small>{facts[item.key] || item.hint}</small>
        </span>
        <ChevronLeft size={18} aria-hidden="true" />
      </>
    );
    return (
      <li key={item.key}>
        {!item.href ? (
          <button type="button" onClick={() => go(item.tab!, { anchor: item.anchor })}>
            {face}
          </button>
        ) : item.href === '/news' || item.href === SIMPLE_PATH ? (
          <Link to={item.href}>{face}</Link>
        ) : (
          <a href={item.href}>{face}</a>
        )}
      </li>
    );
  };
  return (
    <div className="cr-hub">
      {next && (
        <button type="button" className="cr-hub-next" onClick={() => go('الجدولة')}>
          <span className="cr-hub-tv">
            <MiniTv content={next.content} template={data.screen.template} school={data.school} />
          </span>
          <span>
            <small>التالي على الشاشة · {shortDate(next.publish_at)}</small>
            <b>{postTitle(next.content, data.screen.template.displayMode) || 'بلا عنوان'}</b>
          </span>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
      )}
      {moreGroups.map((group) => {
        const items = group.items.filter(visible);
        if (!items.length) return null;
        const id = 'more-' + group.items[0].key;
        return (
          <section key={group.title} aria-labelledby={id}>
            <h2 id={id}>{group.title}</h2>
            <ul className="cr-tiles">{items.map(tile)}</ul>
          </section>
        );
      })}
      <section aria-labelledby="more-help">
        <h2 id="more-help">المساعدة</h2>
        <ul className="cr-tiles">
          <li>
            <button type="button" onClick={openWelcome}>
              <Sparkles size={22} aria-hidden="true" />
              <span>
                <b>البداية والتدريب</b>
                <small>جرّب النشر على تلفاز تدريب، دون أن يتغير شيء</small>
              </span>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
          </li>
          <li>
            <button type="button" onClick={startTour}>
              <Compass size={22} aria-hidden="true" />
              <span>
                <b>الجولة التعريفية</b>
                <small>مكان كل شيء في اللوحة، في دقيقة</small>
              </span>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>
    </div>
  );
}
