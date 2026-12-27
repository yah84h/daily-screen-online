import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, History, Plus, RotateCcw, Trash2 } from 'lucide-react';
import * as api from '@/lib/api';
import { postTitle } from '@/lib/exam';
import type { Post } from '@/lib/types';
import { fmtDateTime, useAdmin } from '../store';
import { useRoom } from './context';
import { MiniTv } from './Tv';
import { ago, dayNumber, daysFrom, monthName, shortDate } from './words';

/**
 * «النشر والسجل»: what is coming, on a calendar, and what was shown before, as pictures. Deleting
 * removes only that appointment; restoring loads an old post into Today as an unpublished draft.
 */
export function Publishing() {
  return (
    <div className="cr-publishing">
      <Calendar />
      <Past />
    </div>
  );
}

/** What a post is called here: its message, or its exams on a screen in exam mode. */
function useTitles() {
  const mode = useAdmin().data?.screen.template.displayMode;
  return (post: Post) => postTitle(post.content, mode) || 'بلا عنوان';
}

const names = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function Calendar() {
  const { data, run, busy } = useAdmin();
  const { schedule, ask } = useRoom();
  const titleOf = useTitles();
  // Pages of four weeks; the first starts on the Sunday of this week.
  const [page, setPage] = useState(0);
  const today = daysFrom(0, 1)[0];
  const sunday = -new Date(today + 'T12:00:00Z').getUTCDay();
  const days = daysFrom(sunday + page * 28, 28);
  const upcoming = data?.schedule ?? [];
  const months = [...new Set([monthName(days[0]), monthName(days[27])])].join(' – ');
  const remove = async (post: Post) => {
    if (
      await ask({
        title: 'حذف هذا الموعد؟',
        text: `«${titleOf(post)}» لن يظهر يوم ${shortDate(post.publish_at)}.`,
        action: 'حذف الموعد',
        danger: true,
      })
    )
      void run(() => api.deletePost(post.id, post.screen_id), 'تم حذف الموعد.');
  };
  return (
    <section className="cr-calendar" id="publishing-upcoming" aria-labelledby="cr-upcoming">
      <header>
        <h2 id="cr-upcoming">المواعيد القادمة</h2>
        <div className="cr-calendar-nav">
          <button
            type="button"
            className="cr-icon"
            aria-label="الأسابيع السابقة"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
          <b aria-live="polite">{months}</b>
          <button
            type="button"
            className="cr-icon"
            aria-label="الأسابيع التالية"
            disabled={page === 5}
            onClick={() => setPage(page + 1)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
        </div>
        <button type="button" className="cr-btn primary" onClick={() => schedule()}>
          <Plus size={18} aria-hidden="true" />
          جدولة المحتوى
        </button>
      </header>
      <div className="cr-month">
        <div className="cr-month-names" aria-hidden="true">
          {names.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <ol>
          {days.map((day) => {
            const posts = upcoming.filter((post) => post.publish_at === day);
            const past = day < today;
            const label = posts.map(titleOf).join('، ');
            const title = day === today ? data?.current && titleOf(data.current) : label;
            return (
              <li key={day}>
                <button
                  type="button"
                  className={
                    'cr-cell' + (posts.length ? ' filled' : '') + (day === today ? ' now' : '')
                  }
                  disabled={past || busy}
                  aria-label={
                    past
                      ? shortDate(day)
                      : posts.length
                        ? `${shortDate(day)}: ${label}. إضافة موعد آخر`
                        : `جدولة المحتوى ليوم ${shortDate(day)}`
                  }
                  onClick={() => schedule(day)}
                >
                  <span>{dayNumber(day)}</span>
                  {title && <b>{title}</b>}
                  {!title && !past && <Plus size={15} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {upcoming.length ? (
        <ul className="cr-rows">
          {upcoming.map((post) => (
            <li key={post.id}>
              <span className="cr-rows-tv">
                <MiniTv
                  content={post.content}
                  template={data!.screen.template}
                  school={data!.school}
                />
              </span>
              <span>
                <b>{titleOf(post)}</b>
                <small>{shortDate(post.publish_at)} · منتصف الليل</small>
              </span>
              <button
                type="button"
                className="cr-icon danger"
                aria-label="حذف الموعد"
                title="حذف الموعد"
                disabled={busy}
                onClick={() => void remove(post)}
              >
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cr-empty">لا مواعيد بعد. اضغط أي يوم لتجدول مسودتك الحالية فيه.</p>
      )}
    </section>
  );
}

function Past() {
  const { data, setContent, setTab, notify } = useAdmin();
  const titleOf = useTitles();
  const history = data?.history ?? [];
  return (
    <section className="cr-past" id="publishing-history" tabIndex={-1} aria-labelledby="cr-history">
      <header>
        <h2 id="cr-history">ما نُشر سابقًا</h2>
        <p>استعادة أي منشور تفتحه كمسودة في «اليوم»، ولا تغيّر الشاشة.</p>
      </header>
      {history.length ? (
        <ul className="cr-films">
          {history.map((post, index) => (
            <li key={post.id}>
              <Picture post={post} />
              <div>
                <b>{titleOf(post)}</b>
                <small title={fmtDateTime(post.created_at)}>
                  {index === 0 ? 'على الشاشة الآن · ' : ''}
                  {ago(post.created_at)}
                </small>
              </div>
              <button
                type="button"
                className="cr-btn compact"
                aria-label={`استعادة «${titleOf(post)}» كمسودة`}
                onClick={() => {
                  setContent(post.content);
                  setTab('الرئيسية');
                  window.scrollTo({ top: 0, behavior: 'instant' });
                  notify('تمت استعادة المنشور كمسودة. انشرها عندما تكون جاهزة.');
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                استعادة
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cr-empty">
          <History size={26} aria-hidden="true" />
          ستظهر هنا كل رسالة تنشرها، لتستعيدها متى شئت.
        </p>
      )}
    </section>
  );
}

/** Renders the post only once it is near the viewport: thirty live screens at once are heavy. */
function Picture({ post }: { post: Post }) {
  const { data } = useAdmin();
  const box = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: '300px' },
    );
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return (
    <span className="cr-film" ref={box}>
      {near && (
        <MiniTv content={post.content} template={data!.screen.template} school={data!.school} />
      )}
    </span>
  );
}
