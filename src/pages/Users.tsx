import '@/web/tokens.css';
import '@/web/staff.css';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/lib/auth';
import { manageStaff, type Staff, type Permissions } from '@/lib/staff';
export default function Users() {
  const { session, permissions, loading } = useAuth();
  const [users, setUsers] = useState<Staff[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rights, setRights] = useState<Permissions>({ admin: false, news: true, daily: false });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const load = async () => {
    try {
      setUsers(await manageStaff({ action: 'list' }));
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  useEffect(() => {
    if (permissions.admin) load();
  }, [permissions.admin]);
  if (loading)
    return (
      <div className="ds-root ds-staff-loading" role="status">
        جارٍ التحميل…
      </div>
    );
  if (!session) return <Navigate to="/login" replace />;
  if (!permissions.admin) return <Navigate to={permissions.daily ? '/admin' : '/news'} replace />;
  const action = async (input: Record<string, unknown>) => {
    setBusy(true);
    try {
      await manageStaff(input);
      setMessage('تم حفظ الحساب.');
      setUsername('');
      setPassword('');
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="ds-root ds-staff news-page" dir="rtl" lang="ar">
      <header>
        <h1>الحسابات والصلاحيات</h1>
        <div className="button-row">
          <Link to="/admin" className="button white">
            الإدارة
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <section className="news-editor">
        {message && (
          <p role="status" className="news-message">
            {message}
          </p>
        )}
        <h2>إضافة حساب</h2>
        <label>
          اسم المستخدم
          <input
            aria-label="اسم المستخدم الجديد"
            value={username}
            autoCapitalize="none"
            autoComplete="off"
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label>
          كلمة المرور
          <input
            aria-label="كلمة المرور الجديدة"
            type="password"
            value={password}
            autoComplete="new-password"
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {(
          [
            ['admin', 'مسؤول كامل'],
            ['news', 'إضافة وتعديل الأخبار'],
            ['daily', 'تعديل الموضوع اليومي والصور'],
          ] as const
        ).map(([key, label]) => (
          <label className="loop-checkbox" key={key}>
            <input
              type="checkbox"
              checked={rights[key]}
              onChange={(e) => setRights((p) => ({ ...p, [key]: e.target.checked }))}
            />
            {label}
          </label>
        ))}
        <button
          className="button primary"
          disabled={busy || !username.trim() || password.length < 8}
          onClick={() => action({ action: 'create', username, password, permissions: rights })}
        >
          إنشاء الحساب
        </button>
        <p className="field-hint">
          المسؤول الكامل يملك جميع الصلاحيات. حساب الأخبار لا يغيّر القالب، وحساب المحتوى اليومي لا
          يدير الحسابات.
        </p>
        {users.map((u) => (
          <UserCard key={u.id} user={u} busy={busy} save={action} />
        ))}
      </section>
    </main>
  );
}
function UserCard({
  user,
  busy,
  save,
}: {
  user: Staff;
  busy: boolean;
  save: (input: Record<string, unknown>) => Promise<void>;
}) {
  const [rights, setRights] = useState(user.permissions);
  const [active, setActive] = useState(user.active);
  const [password, setPassword] = useState('');
  return (
    <article className="school-news-item">
      <h3>
        {user.username}
        {user.owner ? ' · المسؤول الرئيسي' : ''}
      </h3>
      {(
        [
          ['admin', 'مسؤول كامل'],
          ['news', 'الأخبار'],
          ['daily', 'المحتوى اليومي'],
        ] as const
      ).map(([key, label]) => (
        <label className="loop-checkbox" key={key}>
          <input
            type="checkbox"
            disabled={busy || (user.owner && key === 'admin')}
            checked={rights[key]}
            onChange={(e) => setRights((p) => ({ ...p, [key]: e.target.checked }))}
          />
          {label}
        </label>
      ))}
      <label className="loop-checkbox">
        <input
          type="checkbox"
          disabled={busy || user.owner}
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
        />
        الحساب مفعّل
      </label>
      <label>
        كلمة مرور جديدة · اختياري
        <input
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button
        className="button white"
        disabled={busy || (password.length > 0 && password.length < 8)}
        onClick={async () => {
          await save({ action: 'update', id: user.id, permissions: rights, active, password });
          setPassword('');
        }}
      >
        حفظ صلاحيات الحساب
      </button>
    </article>
  );
}
