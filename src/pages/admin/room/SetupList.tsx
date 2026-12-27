import { useEffect, useState } from 'react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { defaultSchool } from '@/lib/types';
import { setupHidden, hideSetup } from '../onboarding';
import { useAdmin } from '../store';
import { num } from './words';

/**
 * First-week checklist on Today. Every tick comes from the school's real data, so finishing a
 * step anywhere (even on another device) ticks it here. It leaves for good once all is done.
 */
export function SetupList() {
  const { data, setModal } = useAdmin();
  const { permissions, staff } = useAuth();
  const id = staff?.id;
  const [hidden, setHidden] = useState(() => !id || setupHidden(id));
  const [started, setStarted] = useState(false);
  const steps = !data
    ? []
    : [
        permissions.admin && {
          key: 'school',
          title: 'أضف اسم المدرسة وشعارها',
          done: !!data.school.logo_url || data.school.name !== defaultSchool.name,
          action: 'إضافة',
          open: () => setModal('school-identity'),
        },
        permissions.admin && {
          key: 'tv',
          title: 'اربط تلفازًا بهذه الشاشة',
          done: data.devices.length > 0,
          action: 'ربط',
          open: () => setModal('pair'),
        },
        {
          key: 'publish',
          title: 'اكتب رسالة وانشرها',
          done: !!data.current,
          action: 'اكتب',
          open: () => {
            const field = document.getElementById('daily-title');
            field?.scrollIntoView({ block: 'center' });
            field?.focus({ preventScroll: true });
          },
        },
      ].filter((step) => !!step);
  const done = steps.filter((step) => step.done).length;
  const complete = !!steps.length && done === steps.length;
  // Say «all done» only to someone who saw the list unfinished.
  useEffect(() => {
    if (!complete && steps.length) setStarted(true);
  }, [complete, steps.length]);
  if (hidden || !id || !steps.length || (complete && !started)) return null;
  const close = () => {
    hideSetup(id);
    setHidden(true);
  };
  const next = steps.find((step) => !step.done);
  return (
    <section
      className={'cr-setup' + (complete ? ' complete' : '')}
      aria-labelledby="cr-setup-title"
    >
      <header>
        <span
          className="cr-ring"
          style={{ '--cr-part': done / steps.length } as React.CSSProperties}
          aria-hidden="true"
        >
          <svg viewBox="0 0 40 40">
            <circle cx="20" cy="20" r="17" />
            {done > 0 && <circle cx="20" cy="20" r="17" pathLength={1} />}
          </svg>
          {complete ? <Check size={18} /> : num(steps.length - done)}
        </span>
        <div>
          <h2 id="cr-setup-title">{complete ? 'شاشتك جاهزة!' : 'جهّز شاشتك'}</h2>
          <p>
            {complete
              ? 'اكتمل الإعداد. من الآن: اكتب، راجع، وانشر.'
              : done
                ? `أنجزت ${num(done)} من ${num(steps.length)}`
                : 'تكتمل كل خطوة وحدها عندما تنجزها'}
          </p>
        </div>
        <button type="button" className="cr-icon" aria-label="إخفاء قائمة التجهيز" onClick={close}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      {!complete && (
        <ol>
          {steps.map((step) => (
            <li key={step.key} className={step.done ? 'done' : ''}>
              <span className="cr-tick" aria-hidden="true">
                {step.done && <Check size={14} />}
              </span>
              <span>
                {step.title}
                {step.done && <span className="sr-only"> (اكتملت)</span>}
              </span>
              {!step.done && (
                <button
                  type="button"
                  className={'cr-btn compact' + (step === next ? ' primary' : '')}
                  aria-label={`${step.action}: ${step.title}`}
                  onClick={step.open}
                >
                  {step.action}
                  <ArrowLeft size={15} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
