import { ChevronLeft, Plus } from 'lucide-react';
import { postTitle } from '@/lib/exam';
import { useAdmin } from '../store';
import { useRoom } from './context';
import { dayNumber, daysFrom, shortDate, weekday } from './words';

/** The next seven days of this screen. A free day opens scheduling with that date chosen. */
export function WeekStrip() {
  const { data, busy } = useAdmin();
  const { schedule, go } = useRoom();
  if (!data) return null;
  const mode = data.screen.template.displayMode;
  return (
    <section className="cr-week" aria-labelledby="cr-week-title">
      <header>
        <h2 id="cr-week-title">الأيام القادمة</h2>
        <button type="button" className="cr-link" onClick={() => go('الجدولة')}>
          كل المواعيد
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      </header>
      <ol>
        {daysFrom(0, 7).map((day, index) => {
          const posts = data.schedule.filter((post) => post.publish_at === day);
          const title = index
            ? postTitle(posts.at(-1)?.content || {}, mode) || (posts.length ? 'بلا عنوان' : '')
            : postTitle(data.current?.content || {}, mode);
          const face = (
            <>
              <span className="cr-day-name">{index ? weekday(day) : 'اليوم'}</span>
              <span className="cr-day-number">{dayNumber(day)}</span>
              <span className="cr-day-title">
                {title || (index ? <Plus size={16} aria-hidden="true" /> : 'لا شيء بعد')}
              </span>
            </>
          );
          const filled = !!title;
          return (
            <li key={day}>
              {index === 0 ? (
                <div className="cr-day now">{face}</div>
              ) : (
                <button
                  type="button"
                  className={'cr-day' + (filled ? ' filled' : '')}
                  disabled={busy}
                  aria-label={
                    filled ? `${shortDate(day)}: ${title}` : `جدولة المحتوى ليوم ${shortDate(day)}`
                  }
                  onClick={() => (filled ? go('الجدولة') : schedule(day))}
                >
                  {face}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
