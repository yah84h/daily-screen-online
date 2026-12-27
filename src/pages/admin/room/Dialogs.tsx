import { useState } from 'react';
import { ArrowUpRight, CalendarPlus, Check, Link2, Monitor, Upload } from 'lucide-react';
import { Screen } from '@/components/Screen';
import * as api from '@/lib/api';
import { examOf, examReady, postTitle } from '@/lib/exam';
import { riyadhToday } from '@/lib/types';
import { useAdmin } from '../store';
import { useRoom } from './context';
import { Sheet } from './Sheet';
import { MiniTv, TvFrame } from './Tv';
import { ago, daysFrom, dayNumber, shortDate, weekday } from './words';

/** The panel's dialogs, opened through the store's `modal` value from any page. */
export function Dialogs() {
  const { modal, setModal } = useAdmin();
  const close = () => setModal('');
  if (modal === 'preview') return <DraftPreview onClose={close} />;
  if (modal === 'published-preview') return <PublishedPreview onClose={close} />;
  if (modal === 'pair') return <Pair onClose={close} />;
  if (modal === 'schedule') return <Schedule onClose={close} />;
  if (modal === 'school-identity')
    return (
      <Sheet title="هوية المدرسة" text="تظهر على كل الشاشات، وفي أعلى هذه اللوحة." onClose={close}>
        <IdentityFields onSaved={close} />
      </Sheet>
    );
  return null;
}

function DraftPreview({ onClose }: { onClose: () => void }) {
  const { content, template, data } = useAdmin();
  return (
    <Sheet
      size="wide"
      label="معاينة الشاشة"
      title="معاينة المسودة"
      text={`كما ستظهر على «${data?.screen.name}» بعد النشر`}
      onClose={onClose}
    >
      <TvFrame>
        <Screen content={content} template={template} school={data?.school} />
      </TvFrame>
    </Sheet>
  );
}

function PublishedPreview({ onClose }: { onClose: () => void }) {
  const { data } = useAdmin();
  return (
    <Sheet
      size="wide"
      label="معاينة المحتوى المنشور"
      title="على الشاشة الآن"
      text={
        data?.current
          ? `«${data.screen.name}» · نُشر ${ago(data.current.created_at)}`
          : `«${data?.screen.name}»`
      }
      onClose={onClose}
    >
      {data?.current ? (
        <TvFrame>
          <Screen
            content={data.current.content}
            template={data.screen.template}
            school={data.school}
          />
        </TvFrame>
      ) : (
        <p className="cr-empty">لم يُنشر محتوى لهذه الشاشة بعد.</p>
      )}
      <div className="cr-sheet-actions">
        <a className="cr-btn" href="/tv" target="_blank" rel="noreferrer">
          فتح صفحة التلفاز
          <ArrowUpRight size={17} aria-hidden="true" />
        </a>
        <p className="cr-note">هذه معاينة لآخر ما نُشر، وليست بثًا مصورًا من التلفاز نفسه.</p>
      </div>
    </Sheet>
  );
}

function Pair({ onClose }: { onClose: () => void }) {
  const { data, run, busy } = useAdmin();
  const { go } = useRoom();
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [screenId, setScreenId] = useState(data?.screen.id || '');
  const [paired, setPaired] = useState(false);
  if (paired)
    return (
      <Sheet
        size="small"
        title="تم الربط"
        text="سيظهر المحتوى على التلفاز خلال ثوانٍ. اترك صفحة ‎/tv مفتوحة عليه."
        onClose={onClose}
      >
        <span className="cr-success" aria-hidden="true">
          <Check size={34} />
        </span>
        <div className="cr-sheet-actions">
          <button
            type="button"
            className="cr-btn"
            onClick={() => {
              onClose();
              setTimeout(() => go('التحكم', { anchor: 'screen-devices' }));
            }}
          >
            إدارة الأجهزة
          </button>
          <button type="button" className="cr-btn primary" onClick={onClose}>
            تم
          </button>
        </div>
      </Sheet>
    );
  return (
    <Sheet title="ربط تلفاز" onClose={onClose}>
      <form
        className="cr-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy || code.length !== 6 || !data) return;
          void run(async () => {
            await api.pairDevice(code, screenId || data.screen.id, label || undefined);
            return true;
          }, 'تم ربط الشاشة. سيظهر المحتوى خلال ثوانٍ.').then((ok) => ok && setPaired(true));
        }}
      >
        <ol className="cr-steps">
          <li>
            افتح هذا العنوان في متصفح التلفاز:
            <code dir="ltr">{location.origin}/tv</code>
          </li>
          <li>سيظهر على التلفاز رمز من ستة أرقام. اكتبه هنا:</li>
        </ol>
        <input
          className="cr-code"
          aria-label="رمز الشاشة"
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          maxLength={6}
          placeholder="000000"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
        />
        <div className="cr-columns">
          {data && data.screens.length > 1 && (
            <label>
              الشاشة
              <select value={screenId} onChange={(event) => setScreenId(event.target.value)}>
                {data.screens.map((screen) => (
                  <option key={screen.id} value={screen.id}>
                    {screen.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            اسم التلفاز (اختياري)
            <input
              placeholder="تلفاز المدخل"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
        </div>
        <div className="cr-sheet-actions">
          <button
            type="submit"
            className="cr-btn primary"
            disabled={busy || code.length !== 6 || !data}
          >
            <Link2 size={18} aria-hidden="true" />
            ربط الشاشة
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function Schedule({ onClose }: { onClose: () => void }) {
  const { content, template, data, run, busy } = useAdmin();
  const { scheduleDate } = useRoom();
  const mode = template.displayMode;
  // An exam board already knows its day.
  const examDay = (mode === 'exam' && examOf(content)?.date) || '';
  const [date, setDate] = useState(scheduleDate || (examDay > riyadhToday() ? examDay : ''));
  const ready = mode === 'exam' ? examReady(content) : !!content.title.trim();
  const taken = data?.schedule.filter((post) => post.publish_at === date) || [];
  const quick = daysFrom(1, 6);
  return (
    <Sheet
      label="جدولة المحتوى"
      title="متى تظهر هذه المسودة؟"
      text="تُعرض وحدها من منتصف الليل بتوقيت الرياض في اليوم الذي تختاره."
      onClose={onClose}
    >
      <div className="cr-subject">
        <span className="cr-subject-tv">
          <MiniTv content={content} template={template} school={data?.school} />
        </span>
        <span>
          <small>المسودة الحالية</small>
          <b>{postTitle(content, mode) || 'بلا عنوان'}</b>
        </span>
      </div>
      <div className="cr-quick-days" role="group" aria-label="أيام قريبة">
        {quick.map((day, index) => (
          <button
            key={day}
            type="button"
            aria-pressed={date === day}
            aria-label={shortDate(day)}
            onClick={() => setDate(day)}
          >
            <small>{index ? weekday(day) : 'غدًا'}</small>
            <b>{dayNumber(day)}</b>
          </button>
        ))}
      </div>
      <label className="cr-line-field">
        أو تاريخ آخر
        <input
          type="date"
          aria-label="تاريخ النشر"
          min={riyadhToday()}
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </label>
      {!!taken.length && (
        <p className="cr-note warn" role="status">
          لديك في هذا اليوم «{postTitle(taken.at(-1)!.content, mode) || 'بلا عنوان'}». سيظهر الأحدث
          جدولةً.
        </p>
      )}
      {!ready && (
        <p className="cr-note warn" role="status">
          {mode === 'exam' ? 'اكتب مادة لجنة واحدة على الأقل أولًا.' : 'أضف عنوانًا للمسودة أولًا.'}
        </p>
      )}
      <div className="cr-sheet-actions">
        <button
          type="button"
          className="cr-btn primary"
          disabled={!date || busy || !data || !ready}
          onClick={() =>
            void run(async () => {
              await api.schedulePost(data!.screen.id, content, date);
              return true;
            }, 'تم حفظ الموعد.').then((ok) => ok && onClose())
          }
        >
          <CalendarPlus size={18} aria-hidden="true" />
          حفظ الموعد
        </button>
        <p className="cr-note">{date ? shortDate(date) : 'اختر يومًا'}</p>
      </div>
    </Sheet>
  );
}

/** School name, motto and logo. Shared by the dialog and the settings page. */
export function IdentityFields({ onSaved }: { onSaved?: () => void }) {
  const { data, chooseImage, run, busy } = useAdmin();
  const [name, setName] = useState(data?.school.name || '');
  const [tagline, setTagline] = useState(data?.school.tagline || '');
  const changed = name.trim() !== data?.school.name || tagline.trim() !== data?.school.tagline;
  return (
    <div className="cr-form">
      <div className="cr-logo">
        <span className="cr-logo-view">
          {data?.school.logo_url ? (
            <img src={data.school.logo_url} alt="شعار المدرسة الحالي" />
          ) : (
            <Monitor size={26} aria-hidden="true" />
          )}
        </span>
        <div>
          <b>شعار المدرسة</b>
          <small>صورة PNG بخلفية شفافة تظهر أوضح على الشاشة.</small>
        </div>
        <button
          type="button"
          className="cr-btn"
          disabled={busy}
          onClick={() => chooseImage('schoolLogo')}
        >
          <Upload size={17} aria-hidden="true" />
          {data?.school.logo_url ? 'تغيير الشعار' : 'رفع الشعار'}
        </button>
      </div>
      <label>
        اسم المدرسة
        <input maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        العبارة تحت الاسم
        <input
          maxLength={80}
          value={tagline}
          onChange={(event) => setTagline(event.target.value)}
        />
      </label>
      <div className="cr-sheet-actions">
        <button
          type="button"
          className="cr-btn primary"
          disabled={busy || !name.trim() || !changed}
          onClick={() =>
            void run(async () => {
              await api.saveSchool({ name: name.trim(), tagline: tagline.trim() });
              return true;
            }, 'تم حفظ هوية المدرسة.').then((ok) => ok && onSaved?.())
          }
        >
          حفظ
        </button>
      </div>
    </div>
  );
}
