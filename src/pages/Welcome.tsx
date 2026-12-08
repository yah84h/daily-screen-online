import '@/web/tokens.css';
import '@/web/public.css';
import { ArrowLeft, CalendarClock, Monitor, Presentation, Radio, Tv } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

const features = [
  {
    icon: Radio,
    title: 'رسالة اليوم',
    text: 'اكتب المحتوى من جوالك، راجعه، ثم انشره على الشاشة التي تختارها.',
  },
  {
    icon: Presentation,
    title: 'العروض التقديمية',
    text: 'ملفات PowerPoint والصور والفيديو للفعاليات، مع تحكم من الجوال.',
  },
  {
    icon: CalendarClock,
    title: 'الجدولة',
    text: 'جهّز محتوى الأيام القادمة بتوقيت الرياض، وارجع لما نشرته سابقًا.',
  },
  {
    icon: Tv,
    title: 'أجهزة العرض',
    text: 'اربط التلفاز برمز من ستة أرقام وتابع حالته من مكان واحد.',
  },
];

/** Public landing page. It never requires an account and never redirects. */
export default function Welcome() {
  const { session, loading, permissions } = useAuth();
  const staff =
    !loading && !!session && (permissions.admin || permissions.daily || permissions.news);
  const workspace = permissions.admin || permissions.daily ? '/admin' : '/news';
  return (
    <div className="ds-root pub-welcome" dir="rtl" lang="ar">
      <header className="pub-header">
        <Link className="pub-brand" to="/">
          <span className="pub-brand-mark" aria-hidden="true">
            <Monitor size={20} />
          </span>
          الشاشة اليومية
        </Link>
        {staff ? (
          <Link className="ds-btn" to={workspace}>
            لوحة التحكم
          </Link>
        ) : (
          <Link className="ds-btn" to="/login">
            تسجيل الدخول
          </Link>
        )}
      </header>
      <main>
        <section className="pub-hero" aria-labelledby="welcome-title">
          <div className="pub-hero-copy">
            <span className="pub-kicker">شاشات المدرسة، من مكان واحد</span>
            <h1 id="welcome-title">أهلًا بك في الشاشة اليومية</h1>
            <p>منصة المدرسة لإدارة محتوى شاشات العرض: رسالة اليوم، العروض، والجدولة.</p>
            <div className="pub-actions">
              {staff ? (
                <Link className="ds-btn primary" to={workspace}>
                  متابعة إلى لوحة التحكم
                  <ArrowLeft size={18} aria-hidden="true" />
                </Link>
              ) : (
                <Link className="ds-btn primary" to="/login">
                  الدخول إلى لوحة التحكم
                  <ArrowLeft size={18} aria-hidden="true" />
                </Link>
              )}
              <a className="ds-btn" href="/tv">
                <Tv size={18} aria-hidden="true" />
                فتح شاشة العرض
              </a>
            </div>
          </div>
          <div className="pub-tv" aria-hidden="true">
            <div className="pub-tv-screen">
              <header>
                <span>شاشة المدرسة</span>
                <i>● على الشاشة</i>
              </header>
              <strong>
                بداية صغيرة، أثر كبير.
                <small>رسالة اليوم</small>
              </strong>
              <footer>
                <span>الأحد</span>
                <span>٠٧:٣٠</span>
              </footer>
            </div>
            <div className="pub-tv-stand" />
          </div>
        </section>
        <ul className="pub-features" aria-label="ماذا تقدم المنصة">
          {features.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span aria-hidden="true">
                <Icon size={20} />
              </span>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
      <footer className="pub-footer">
        <span>الشاشة اليومية</span>
        <span>
          لأجهزة التلفاز: افتح <a href="/tv">/tv</a> ثم أدخل الرمز الظاهر عليها في لوحة التحكم.
        </span>
      </footer>
    </div>
  );
}
