import '@/web/tokens.css';
import '@/web/public.css';
import { useState, type FormEvent } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { changeOwnPassword } from '@/lib/staff';
export default function Password() {
  const { session, loading, refresh, permissions, signOut } = useAuth();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  if (loading)
    return (
      <div className="ds-root pub-loading" role="status">
        جارٍ التحميل…
      </div>
    );
  if (!session) return <Navigate to="/login" replace />;
  const home = permissions.admin || permissions.daily ? '/admin' : '/news';
  if (done) return <Navigate to={home} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (password !== confirm) throw Error('كلمتا المرور غير متطابقتين');
      await changeOwnPassword(current, password);
      await refresh();
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ds-root pub-auth" dir="rtl" lang="ar">
      <main>
        <form className="pub-form" onSubmit={submit} aria-labelledby="password-title">
          <div>
            <h1 id="password-title">تغيير كلمة المرور</h1>
            <p className="pub-form-lead">غيّر كلمة مرور حسابك من داخل لوحة الإدارة.</p>
          </div>
          <label className="pub-field">
            كلمة المرور الحالية
            <input
              aria-label="كلمة المرور الحالية"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              required
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
          <label className="pub-field">
            كلمة المرور الجديدة
            <input
              aria-label="كلمة المرور الجديدة"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label className="pub-field">
            تأكيد كلمة المرور
            <input
              aria-label="تأكيد كلمة المرور"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="pub-alert">
              {error}
            </p>
          )}
          <button className="ds-btn primary block" disabled={busy}>
            حفظ كلمة المرور
          </button>
          <Link className="ds-btn block" to={home}>
            العودة
          </Link>
          <button type="button" className="pub-link-button" onClick={signOut}>
            تسجيل الخروج
          </button>
        </form>
      </main>
    </div>
  );
}
