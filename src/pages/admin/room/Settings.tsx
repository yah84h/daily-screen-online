import { useState } from 'react';
import { Check, Eraser, HardDrive, Pencil, Plus, School, Trash2, X } from 'lucide-react';
import type { Screen as ScreenRow } from '@/lib/types';
import * as api from '@/lib/api';
import { modeName } from '../DisplayModes';
import { MonitorLink } from '../MonitorLink';
import { useAdmin } from '../store';
import { Card } from './Card';
import { useRoom } from './context';
import { IdentityFields } from './Dialogs';
import { num } from './words';

/** Screens, school identity and storage. */
export function Settings() {
  const { data, run, busy, template, dirty, templateDirty, selectScreen, notify } = useAdmin();
  const { ask } = useRoom();
  const [name, setName] = useState('');
  const add = async () => {
    if (busy || !name.trim()) return;
    const screen = await run(() => api.createScreen(name, template), 'تمت إضافة الشاشة.');
    if (!screen) return;
    setName('');
    if (
      (dirty || templateDirty) &&
      !(await ask({
        title: `الانتقال إلى «${screen.name}»؟`,
        text: 'أُضيفت الشاشة. الانتقال إليها الآن يتجاهل تعديلاتك التي لم تُحفظ.',
        action: 'تجاهل وانتقل',
        danger: true,
      }))
    )
      return;
    selectScreen(screen.id, true);
  };
  const clean = async () => {
    if (
      await ask({
        title: 'حذف الصور غير المستخدمة؟',
        text: 'تُحذف نهائيًا كل صورة لا يستخدمها منشور أو موعد أو تصميم.',
        action: 'حذف نهائي',
        danger: true,
      })
    )
      void run(() => api.cleanupMedia()).then(
        (result) =>
          result && notify(`حُذفت ${num(result.deleted)} صورة، وبقيت ${num(result.kept)} مستخدمة.`),
      );
  };
  return (
    <div className="cr-settings">
      <section className="cr-screens" aria-labelledby="cr-screens-title">
        <header>
          <h2 id="cr-screens-title">الشاشات</h2>
          <p>لكل شاشة محتواها وتصميمها وأجهزتها. اختر واحدة لتعمل عليها.</p>
        </header>
        <ul>
          {data?.screens.map((screen, index) => (
            <ScreenCard key={screen.id} screen={screen} index={index} />
          ))}
          <li className="cr-screen-new">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void add();
              }}
            >
              <label htmlFor="cr-new-screen">شاشة جديدة</label>
              <input
                id="cr-new-screen"
                placeholder="مثال: شاشة المعلمين"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <button type="submit" className="cr-btn" disabled={busy || !name.trim()}>
                <Plus size={18} aria-hidden="true" />
                إضافة
              </button>
            </form>
          </li>
        </ul>
      </section>
      <div className="cr-settings-side">
        <Card title="هوية المدرسة" icon={School}>
          {/* Remounts when the saved values change elsewhere, so the fields never go stale. */}
          <IdentityFields key={(data?.school.name || '') + data?.school.tagline} />
        </Card>
        <Card id="settings-storage" title="التخزين" icon={HardDrive}>
          <p className="cr-note">
            احذف الصور التي رفعتها ولم يعد يستخدمها أي منشور أو موعد أو تصميم.
          </p>
          <button type="button" className="cr-btn" disabled={busy} onClick={() => void clean()}>
            <Eraser size={17} aria-hidden="true" />
            تنظيف الصور غير المستخدمة
          </button>
        </Card>
        <p className="cr-note">التوقيت: الرياض وجدة · دقة العرض: 4K</p>
      </div>
    </div>
  );
}

function ScreenCard({ screen, index }: { screen: ScreenRow; index: number }) {
  const { data, run, busy } = useAdmin();
  const { ask, switchScreen } = useRoom();
  const [name, setName] = useState<string | null>(null);
  const current = screen.id === data?.screen.id;
  const rename = () => {
    if (!name?.trim() || busy) return;
    void run(async () => {
      await api.renameScreen(screen.id, name.trim());
      return true;
    }, 'تمت إعادة التسمية.').then((ok) => ok && setName(null));
  };
  const remove = async () => {
    if (
      await ask({
        title: `حذف «${screen.name}»؟`,
        text: 'تُحذف معها كل منشوراتها ومواعيدها، ويُلغى ربط أجهزتها. لا يمكن التراجع.',
        action: 'حذف الشاشة',
        danger: true,
      })
    )
      void run(() => api.deleteScreen(screen.id), 'تم حذف الشاشة.');
  };
  return (
    <li className={'cr-screen-card' + (current ? ' current' : '')}>
      {name === null ? (
        <header>
          <span>
            <b>{screen.name}</b>
            <small>{modeName(screen.template.displayMode || 'daily')}</small>
          </span>
          {current ? (
            <em>
              <Check size={14} aria-hidden="true" />
              تعمل عليها الآن
            </em>
          ) : (
            <button
              type="button"
              className="cr-btn compact"
              aria-label={`تحديد «${screen.name}»`}
              onClick={() => switchScreen(screen.id)}
            >
              تحديد
            </button>
          )}
        </header>
      ) : (
        <form
          className="cr-rename"
          onSubmit={(event) => {
            event.preventDefault();
            rename();
          }}
        >
          <input
            autoFocus
            aria-label="اسم الشاشة"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && setName(null)}
          />
          <button type="submit" className="cr-icon solid" aria-label="حفظ" disabled={busy}>
            <Check size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="cr-icon"
            aria-label="إلغاء التسمية"
            onClick={() => setName(null)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </form>
      )}
      <div className="cr-screen-tools">
        <button
          type="button"
          className="cr-btn compact ghost"
          aria-label={`تسمية «${screen.name}»`}
          onClick={() => setName(screen.name)}
        >
          <Pencil size={16} aria-hidden="true" />
          تسمية
        </button>
        <button
          type="button"
          className="cr-btn compact ghost danger-text"
          aria-label="حذف الشاشة"
          disabled={busy || (data?.screens.length || 0) < 2}
          title={(data?.screens.length || 0) < 2 ? 'لا يمكن حذف آخر شاشة' : undefined}
          onClick={() => void remove()}
        >
          <Trash2 size={16} aria-hidden="true" />
          حذف
        </button>
      </div>
      <MonitorLink id={screen.id} index={index} />
    </li>
  );
}
