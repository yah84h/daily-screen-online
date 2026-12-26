import '@/web/tokens.css';
import '@/web/public.css';
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Eye, EyeOff, Monitor } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { signInUsername } from '@/lib/staff';
import { ThemeToggle } from '@/components/ThemeToggle';
import { WORDMARK } from '@/lib/brand';

/** Sign-in form only. Signed-in staff go straight to the workspace their permissions allow. */
export default function Login() {
  const { session, loading, permissions, error: authError, refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (
    !loading &&
    session &&
    !authError &&
    (permissions.admin || permissions.daily || permissions.news)
  )
    return (
      <Navigate
        to={
          permissions.admin || permissions.daily
            ? new URLSearchParams(location.search).get('next') === '/news' && permissions.news
              ? '/news'
              : '/admin'
            : '/news'
        }
        replace
      />
    );
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await signInUsername(username, password);
      if (r.error) throw Error(r.error.message);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ds-root pub-auth" dir="rtl" lang="ar">
      <header className="pub-header">
        <Link className="pub-brand" to="/">
          <span className="pub-brand-mark" aria-hidden="true">
            <Monitor size={20} />
          </span>
          <span className="ds-wordmark">{WORDMARK}</span>
        </Link>
        <ThemeToggle />
      </header>
      <main>
        <form
          className="pub-form"
          onSubmit={submit}
          aria-busy={busy || loading}
          aria-labelledby="login-title"
        >
          <div>
            <h1 id="login-title">تسجيل الدخول</h1>
            <p className="pub-form-lead">لحسابات المدرسة فقط.</p>
          </div>
          {!supabaseConfigured && (
            <p className="pub-alert">تسجيل الدخول غير مهيأ بعد. تواصل مع مسؤول المدرسة.</p>
          )}
          <label className="pub-field">
            اسم المستخدم أو البريد الإلكتروني
            <input
              aria-label="اسم المستخدم"
              type="text"
              dir="ltr"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={busy}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label className="pub-field">
            كلمة المرور
            <div className="pub-password">
              <input
                type={show ? 'text' : 'password'}
                aria-label="كلمة المرور"
                dir="ltr"
                autoComplete="current-password"
                required
                disabled={busy}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                aria-pressed={show}
                onClick={() => setShow((v) => !v)}
              >
                {show ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </label>
          {(error || authError) && (
            <p className="pub-alert" role="alert">
              {error || authError}
            </p>
          )}
          {session && !permissions.admin && !permissions.daily && !permissions.news && (
            <p className="pub-alert">
              الحساب لا يملك صلاحيات. تواصل مع المسؤول أو{' '}
              <button type="button" onClick={() => supabase.auth.signOut()}>
                سجّل الخروج
              </button>
              .
            </p>
          )}
          <button
            className="ds-btn primary block"
            type="submit"
            disabled={busy || loading || !supabaseConfigured}
          >
            {busy ? (
              <Loader2 className="ds-spin" size={18} aria-hidden="true" />
            ) : (
              <ArrowLeft size={18} aria-hidden="true" />
            )}
            {busy ? 'جارٍ الدخول…' : 'تسجيل الدخول'}
          </button>
          <p className="pub-note">تحتاج إلى حساب؟ تواصل مع مسؤول المدرسة.</p>
        </form>
      </main>
    </div>
  );
}
