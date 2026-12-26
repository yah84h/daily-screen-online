import { KnowledgeLibrary } from './news/KnowledgeLibrary';
import '@/news-workspace.css';
import '@/web/tokens.css';
import '@/web/staff.css';
import { dailyTechQuestions } from '@/lib/techQuestions';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Newspaper,
  SlidersHorizontal,
  Monitor,
  Check,
  EyeOff,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { loadAdmin, notifyScreen } from '@/lib/api';
import {
  activeSchoolNews,
  schoolNewsSource,
  cachedTechNews,
  fetchTechNews,
  newsOf,
  type NewsSettings,
  type SchoolNews,
  type TechNews,
} from '@/lib/news';
import type { Screen } from '@/lib/types';
const dateText = (s: string) =>
  new Date(s).toLocaleDateString('ar-SA-u-ca-gregory', {
    timeZone: 'Asia/Riyadh',
    day: 'numeric',
    month: 'short',
  });
export default function News() {
  const { session, loading, permissions, signOut } = useAuth();
  const [screens, setScreens] = useState<Screen[]>([]);
  const [screenId, setScreenId] = useState('');
  const [settings, setSettings] = useState<NewsSettings>(newsOf());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState<'school' | 'feed' | 'knowledge'>('school');
  const [feed, setFeed] = useState<TechNews[]>(cachedTechNews);
  const [feedError, setFeedError] = useState('');
  const [feedBusy, setFeedBusy] = useState(false);
  const drafts = useRef(new Map<string, NewsSettings>());
  useEffect(() => {
    if (!session || !permissions.news) return;
    let alive = true;
    loadAdmin()
      .then((d) => {
        if (alive) {
          setScreens(d.screens);
          setScreenId(d.screen.id);
          setSettings(newsOf(d.screen.template.news));
        }
      })
      .catch((e) => {
        if (alive) setMessage(e.message);
      });
    return () => {
      alive = false;
    };
  }, [session?.user.id, permissions.news]);
  useEffect(() => {
    if (!session || !permissions.news) return;
    let alive = true;
    setFeedBusy(true);
    fetchTechNews()
      .then((v) => {
        if (alive) setFeed(v);
      })
      .catch(() => {
        if (alive) setFeedError('تعذر جلب أخبار جديدة؛ آخر الأخبار المحفوظة باقية.');
      })
      .finally(() => {
        if (alive) setFeedBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [session?.user.id, permissions.news]);
  if (loading)
    return (
      <div className="ds-root ds-staff-loading" role="status">
        جارٍ التحميل…
      </div>
    );
  if (!session) return <Navigate to="/login?next=/news" replace />;
  if (!permissions.news)
    return permissions.admin || permissions.daily ? (
      <main className="ds-root ds-staff news-studio" dir="rtl" lang="ar">
        <header className="news-studio-header">
          <div>
            <h1>مكتب الأخبار والمعرفة</h1>
            <p>الومضات والاقتباسات التقنية مع مصادرها.</p>
          </div>
          <Link className="button white" to="/admin">
            لوحة الإدارة
          </Link>
        </header>
        <KnowledgeLibrary />
      </main>
    ) : (
      <Navigate to="/login" replace />
    );
  const change = (p: Partial<NewsSettings>) => {
    setSettings((s) => ({ ...s, ...p }));
    setMessage('');
  };
  const edit = (id: string, p: Partial<SchoolNews>) =>
    change({ items: settings.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const add = () => {
    change({ items: [...settings.items, { id: crypto.randomUUID(), text: '', enabled: true }] });
    setTab('school');
  };
  const move = (index: number, by: number) => {
    const items = [...settings.items];
    [items[index], items[index + by]] = [items[index + by], items[index]];
    change({ items });
  };
  const selected = screens.find((s) => s.id === screenId);
  const dirty =
    !!screenId && JSON.stringify(settings) !== JSON.stringify(newsOf(selected?.template.news));
  const active = activeSchoolNews(settings);
  const visibleFeed = feed.filter((i) => !settings.hiddenTechIds?.includes(i.id));
  const preview = settings.enabled
    ? active[0]
      ? { text: active[0].text, source: schoolNewsSource(active[0]) }
      : settings.apiEnabled && visibleFeed[0]
        ? {
            ...visibleFeed[0],
            text:
              settings.translateArabic !== false && visibleFeed[0].translatedText
                ? visibleFeed[0].translatedText!
                : visibleFeed[0].text,
            summary:
              settings.translateArabic !== false && visibleFeed[0].translatedText
                ? visibleFeed[0].translatedSummary
                : visibleFeed[0].summary,
          }
        : undefined
    : undefined;
  const publish = async () => {
    setBusy(true);
    setMessage('');
    try {
      const result = await supabase.rpc('save_screen_news', {
        p_screen_id: screenId,
        p_news: settings,
      });
      if (result.error) throw Error(result.error.message);
      await notifyScreen(screenId);
      const saved = newsOf(result.data);
      setSettings(saved);
      drafts.current.delete(screenId);
      setScreens((s) =>
        s.map((v) => (v.id === screenId ? { ...v, template: { ...v.template, news: saved } } : v)),
      );
      setMessage('تم نشر الأخبار على الشاشة.');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="ds-root ds-staff news-studio" dir="rtl" lang="ar">
      <header className="news-studio-header">
        <div>
          <span className="news-eyebrow">مساحة المدرسة</span>
          <h1>مكتب الأخبار والمعرفة</h1>
          <p>إعلانات المدرسة، الأخبار، والومضات التقنية في مساحة واحدة.</p>
        </div>
        <div className="button-row">
          {(permissions.admin || permissions.daily) && (
            <Link className="button white" to="/admin">
              لوحة الإدارة
            </Link>
          )}
          {permissions.admin && (
            <Link className="button white" to="/users">
              الحسابات
            </Link>
          )}
          <Link className="text-button" to="/password">
            كلمة المرور
          </Link>
          <button className="text-button" onClick={signOut}>
            تسجيل الخروج
          </button>
          <ThemeToggle />
        </div>
      </header>
      <section className="news-context-bar">
        <label>
          <Monitor size={20} />
          <span>شاشة النشر</span>
          <select
            aria-label="شاشة الأخبار"
            value={screenId}
            disabled={busy || !screenId}
            onChange={(e) => {
              drafts.current.set(screenId, settings);
              setScreenId(e.target.value);
              setSettings(
                drafts.current.get(e.target.value) ||
                  newsOf(screens.find((s) => s.id === e.target.value)?.template.news),
              );
              setMessage('');
            }}
          >
            {screens.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <span className={'news-save-state ' + (dirty ? 'unsaved' : '')}>
          <i />
          {dirty ? 'تعديلات لم تُنشر' : 'محفوظ على الشاشة'}
        </span>
      </section>
      {message && (
        <div role="status" className="news-message">
          {message}
        </div>
      )}
      <div className="news-studio-grid">
        <section className="news-main-panel">
          <div className="news-panel-title">
            <div>
              <h2>المحتوى</h2>
              <p>{active.length} إعلان نشط · مصادر تقنية إنجليزية فقط</p>
            </div>
            <button
              className="button primary"
              disabled={busy || !screenId || settings.items.length >= 30}
              onClick={add}
            >
              <Plus size={18} />
              إضافة إعلان
            </button>
          </div>
          <div className="news-tab-bar" role="tablist" aria-label="محتوى الأخبار">
            <button role="tab" aria-selected={tab === 'school'} onClick={() => setTab('school')}>
              <Newspaper size={18} />
              إعلانات المدرسة <small>{settings.items.length}</small>
            </button>
            <button role="tab" aria-selected={tab === 'feed'} onClick={() => setTab('feed')}>
              الأخبار التقنية <small>{feed.length}</small>
            </button>
            <button
              role="tab"
              aria-selected={tab === 'knowledge'}
              onClick={() => setTab('knowledge')}
            >
              الومضات والاقتباسات
            </button>
          </div>
          {tab === 'knowledge' ? (
            <KnowledgeLibrary
              disabled={busy || !screenId || settings.items.length >= 30}
              onUse={(text) => {
                change({
                  items: [
                    ...settings.items,
                    { id: crypto.randomUUID(), text: text.slice(0, 300), enabled: true },
                  ],
                });
                setTab('school');
                setMessage(
                  text.length > 300
                    ? 'أُضيف الإعلان كمسودة واختُصر إلى ٣٠٠ حرف. راجعه قبل النشر.'
                    : 'أُضيف النص كإعلان غير منشور. راجعه ثم انشر الأخبار.',
                );
              }}
            />
          ) : tab === 'school' ? (
            <div className="news-announcements">
              {!settings.items.length && (
                <div className="news-empty">
                  <Newspaper size={32} />
                  <h3>أول إعلان يبدأ هنا</h3>
                  <p>موعد اختبار، تذكير، أو إنجاز يستحق الظهور.</p>
                  <button className="button white" disabled={!screenId || busy} onClick={add}>
                    إضافة أول إعلان
                  </button>
                </div>
              )}
              {settings.items.map((i, index) => {
                const expired = !!i.expiresAt && Date.parse(i.expiresAt) <= Date.now();
                return (
                  <article className="news-announcement" key={i.id}>
                    <header>
                      <span>إعلان {index + 1}</span>
                      <span className={'notice-status ' + (!i.enabled || expired ? 'muted' : '')}>
                        {!i.enabled ? 'مخفي' : expired ? 'منتهي' : 'جاهز للعرض'}
                      </span>
                    </header>
                    <label>
                      نص الإعلان
                      <textarea
                        aria-label="نص الخبر"
                        maxLength={300}
                        placeholder="مثال: اختبار الرياضيات يوم الأحد، الحصة الثانية."
                        value={i.text}
                        disabled={busy}
                        onChange={(e) => edit(i.id, { text: e.target.value })}
                      />
                      <small className="news-char-count">{i.text.length} / 300</small>
                    </label>
                    <div className="news-announcement-options">
                      <label>
                        اسم المعلم · اختياري
                        <input
                          aria-label="اسم المعلم"
                          type="text"
                          maxLength={80}
                          placeholder="اسم المعلم"
                          disabled={busy}
                          value={i.teacher || ''}
                          onChange={(e) => edit(i.id, { teacher: e.target.value })}
                        />
                      </label>
                      <label>
                        السنة الدراسية · اختياري
                        <select
                          aria-label="السنة الدراسية للخبر"
                          disabled={busy}
                          value={i.year || ''}
                          onChange={(e) => edit(i.id, { year: e.target.value || undefined })}
                        >
                          <option value="">كل السنوات</option>
                          <option value="first">الأول الثانوي</option>
                          <option value="second">الثاني الثانوي</option>
                          <option value="third">الثالث الثانوي</option>
                        </select>
                      </label>
                      <label>
                        ينتهي تلقائيًا · توقيت جدة
                        <input
                          type="datetime-local"
                          aria-label="انتهاء الخبر"
                          value={
                            i.expiresAt
                              ? new Date(Date.parse(i.expiresAt) + 3 * 3600000)
                                  .toISOString()
                                  .slice(0, 16)
                              : ''
                          }
                          disabled={busy}
                          onChange={(e) =>
                            edit(i.id, {
                              expiresAt: e.target.value
                                ? new Date(e.target.value + ':00+03:00').toISOString()
                                : undefined,
                            })
                          }
                        />
                      </label>
                      <label className="news-check">
                        <input
                          type="checkbox"
                          checked={i.enabled}
                          disabled={busy}
                          onChange={(e) => edit(i.id, { enabled: e.target.checked })}
                        />
                        إظهار الإعلان
                      </label>
                    </div>
                    <footer>
                      <div>
                        <button
                          aria-label={'تقديم الإعلان ' + (index + 1)}
                          disabled={busy || index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp size={17} />
                        </button>
                        <button
                          aria-label={'تأخير الإعلان ' + (index + 1)}
                          disabled={busy || index === settings.items.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown size={17} />
                        </button>
                        <button
                          aria-label={'نسخ الإعلان ' + (index + 1)}
                          disabled={busy || settings.items.length >= 30}
                          onClick={() =>
                            change({
                              items: [
                                ...settings.items.slice(0, index + 1),
                                { ...i, id: crypto.randomUUID() },
                                ...settings.items.slice(index + 1),
                              ],
                            })
                          }
                        >
                          <Copy size={17} />
                        </button>
                      </div>
                      <button
                        className="news-delete"
                        aria-label={'حذف الإعلان ' + (index + 1)}
                        disabled={busy}
                        onClick={() =>
                          change({ items: settings.items.filter((v) => v.id !== i.id) })
                        }
                      >
                        <Trash2 size={17} />
                        حذف
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="news-feed-list">
              <p className="field-hint">
                عناوين أصلية من BBC Technology وArs Technica وMIT News. يمكنك إخفاء خبر لا يناسب
                الشاشة، دون حذف بيانات المصدر.
              </p>
              {feedError && (
                <p role="status" className="news-message">
                  {feedError}
                </p>
              )}
              {feedBusy && !feed.length && <p>جارٍ تحميل العناوين…</p>}
              {!feedBusy && !feed.length && (
                <div className="news-empty">
                  لا تتوفر أخبار محفوظة بعد. إعلانات المدرسة تعمل دون مصادر خارجية.
                </div>
              )}
              {feed.map((item) => {
                const hidden = settings.hiddenTechIds?.includes(item.id);
                return (
                  <article
                    dir="ltr"
                    className={'news-feed-card ' + (hidden ? 'is-hidden' : '')}
                    key={item.id}
                  >
                    <div>
                      <a href={item.url} target="_blank" rel="noreferrer">
                        {item.source} ↗
                      </a>
                      <time>{dateText(item.publishedAt)}</time>
                    </div>
                    <h3 dir="auto">
                      {settings.translateArabic !== false && item.translatedText
                        ? item.translatedText
                        : item.text}
                    </h3>
                    {(settings.translateArabic !== false && item.translatedText
                      ? item.translatedSummary
                      : item.summary) && (
                      <p className="news-feed-brief" dir="auto">
                        {settings.translateArabic !== false && item.translatedText
                          ? item.translatedSummary
                          : item.summary}
                      </p>
                    )}
                    {settings.translateArabic !== false && (
                      <small className="field-hint">
                        {item.translatedText
                          ? 'ترجمة آلية من مصدر إنجليزي'
                          : 'تعذرت الترجمة؛ معروض بالنص الأصلي'}
                      </small>
                    )}
                    {item.translatedText && (
                      <details>
                        <summary>النص الإنجليزي الأصلي</summary>
                        <p dir="ltr">{item.text}</p>
                        {item.summary && <p dir="ltr">{item.summary}</p>}
                      </details>
                    )}
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() =>
                        change({
                          hiddenTechIds: hidden
                            ? (settings.hiddenTechIds || []).filter((id) => id !== item.id)
                            : [...(settings.hiddenTechIds || []), item.id].slice(-100),
                        })
                      }
                    >
                      {hidden ? <Check size={16} /> : <EyeOff size={16} />}{' '}
                      {hidden ? 'إظهار على الشاشة' : 'إخفاء عن الشاشة'}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <aside className="news-side-panel">
          <section className="news-preview-panel">
            <span className="news-eyebrow">معاينة قبل النشر</span>
            <div className="news-mini-screen">
              <div
                className="news-preview-glass"
                dir="auto"
                style={{
                  background: `color-mix(in srgb,#fff ${settings.opacity ?? 56}%,transparent)`,
                }}
              >
                <p dir="auto">
                  {preview?.text ||
                    (settings.enabled ? 'إعلانك القادم سيظهر هنا' : 'بطاقة الأخبار مخفية حاليًا')}
                </p>
                {preview && 'summary' in preview && preview.summary && (
                  <p className="news-preview-brief" dir="auto">
                    {preview.summary}
                  </p>
                )}
                <small>{preview?.source || 'المدرسة'}</small>
              </div>
            </div>
            <p className="field-hint">
              شريط ممتد بعرض الشاشة، مع انتقال هادئ بين الأخبار دون تمرير النص.
            </p>
          </section>
          <section className="news-settings-panel">
            <h2>
              <SlidersHorizontal size={19} />
              إعدادات العرض
            </h2>
            <label className="news-setting-row">
              <span>
                <b>عرض البطاقة</b>
                <small>إخفاؤها لا يحذف الأخبار.</small>
              </span>
              <input
                aria-label="إظهار شريط الأخبار"
                type="checkbox"
                checked={settings.enabled}
                disabled={busy}
                onChange={(e) => change({ enabled: e.target.checked })}
              />
            </label>
            <label className="news-setting-row">
              <span>
                <b>أخبار تقنية تلقائية</b>
                <small dir="ltr">BBC · Ars Technica · MIT News</small>
              </span>
              <input
                aria-label="الأخبار التقنية التلقائية"
                type="checkbox"
                checked={settings.apiEnabled}
                disabled={busy}
                onChange={(e) => change({ apiEnabled: e.target.checked })}
              />
            </label>
            <label className="news-setting-row">
              <span>
                <b>أسئلة وأجوبة واقتباسات تقنية</b>
                <small>٦ أسئلة تتغير يوميًا بتوقيت جدة، بين مجموعات الأخبار.</small>
              </span>
              <input
                aria-label="الاقتباسات التقنية"
                type="checkbox"
                checked={settings.quotesEnabled !== false}
                disabled={busy}
                onChange={(e) => change({ quotesEnabled: e.target.checked })}
              />
            </label>
            <label className="news-setting-row">
              <span>
                <b>ترجمة الأخبار للعربية</b>
                <small>مصادر إنجليزية؛ تظهر الترجمة الآلية عند توفرها.</small>
              </span>
              <input
                aria-label="ترجمة الأخبار للعربية"
                type="checkbox"
                checked={settings.translateArabic !== false}
                disabled={busy}
                onChange={(e) => change({ translateArabic: e.target.checked })}
              />
            </label>
            <label className="news-duration">
              مدة ظهور الخبر <b>{settings.speed} ثانية</b>
              <input
                aria-label="سرعة حركة الشريط"
                type="range"
                min="12"
                max="90"
                value={settings.speed}
                disabled={busy}
                onChange={(e) => change({ speed: +e.target.value })}
              />
              <small>
                مدة أكبر = انتقال أهدأ. تُحدّث الأخبار التلقائية كل ٢٤ ساعة، وانتهاء إعلانات المدرسة
                مستقل عنها.
              </small>
            </label>
            <label className="news-duration">
              وضوح خلفية الشريط <b>{settings.opacity ?? 56}%</b>
              <input
                aria-label="وضوح خلفية الشريط"
                type="range"
                min="35"
                max="85"
                value={settings.opacity ?? 56}
                disabled={busy}
                onChange={(e) => change({ opacity: +e.target.value })}
              />
              <small>قيمة أقل = شفافية أكثر، مع الحفاظ على وضوح النص.</small>
            </label>
          </section>
          <details className="news-qa-library">
            <summary>أسئلة اليوم · ٦ من ٤٠</summary>
            {dailyTechQuestions(new Date()).map((q) => (
              <article key={q.id}>
                <b>{q.text}</b>
                <p>{q.summary}</p>
                <a href={q.url} target="_blank" rel="noreferrer">
                  مرجع للتوسع ↗
                </a>
              </article>
            ))}
          </details>
        </aside>
      </div>
      <footer className="news-publish-bar">
        <div>
          <b>{dirty ? 'جاهز لنشر تعديلاتك؟' : 'كل شيء محفوظ'}</b>
          <small>تصل الأخبار إلى الشاشة دون تغيير القالب أو الحصص.</small>
        </div>
        <button
          className="button primary"
          disabled={busy || !screenId || settings.items.some((i) => !i.text.trim())}
          onClick={publish}
        >
          {busy ? 'جارٍ النشر…' : 'نشر الأخبار'}
          <Check size={18} />
        </button>
      </footer>
    </main>
  );
}
