import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Compass, FlaskConical } from 'lucide-react';
import type { TourStatus } from '../onboarding';
import { PracticeScreen, PracticeStudio, firstMessage } from './PracticeStudio';

/**
 * First visit: hello, try publishing on a pretend TV, then the real panel. Opens by itself once
 * per user and device; «تخطَّ» and Escape leave at any point. Nothing here can reach a real screen.
 */
export function Welcome({
  name,
  onClose,
  onTour,
}: {
  name: string;
  onClose: (status: TourStatus) => void;
  onTour: () => void;
}) {
  const [step, setStep] = useState(0);
  const [published, setPublished] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    dialog.current?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  const skip = () => onClose(published ? 'done' : 'skipped');
  return (
    <dialog
      ref={dialog}
      className="cr-welcome"
      dir="rtl"
      aria-labelledby="cr-welcome-title"
      onCancel={(event) => {
        event.preventDefault();
        skip();
      }}
      onClose={() => !dialog.current?.open && skip()}
    >
      <div className="cr-welcome-bar">
        <ol aria-label="مراحل البداية">
          {['أهلًا', 'جرّب', 'انطلق'].map((label, index) => (
            <li key={label} aria-current={index === step ? 'step' : undefined}>
              <span className={index <= step ? 'on' : ''} aria-hidden="true" />
              <span className="sr-only">{label}</span>
            </li>
          ))}
        </ol>
        {step < 2 && (
          <button type="button" className="cr-btn ghost" onClick={skip}>
            تخطَّ
          </button>
        )}
      </div>
      <div className={'cr-welcome-body step-' + step} key={step}>
        {step === 0 && (
          <>
            <div className="cr-welcome-tv" aria-hidden="true">
              <div className="cr-try-glass">
                <PracticeScreen message={{ ...firstMessage, title: 'أهلًا ' + name }} />
              </div>
            </div>
            <div className="cr-welcome-text">
              <h2 id="cr-welcome-title" ref={heading} tabIndex={-1}>
                شاشات مدرستك، بين يديك
              </h2>
              <p>
                تكتب الرسالة هنا، وتراها كما ستظهر على التلفاز، ثم تنشرها بضغطة. جرّبها الآن على
                تلفاز تدريب، ولن يتغير أي تلفاز حقيقي.
              </p>
              <button type="button" className="cr-btn primary big" onClick={() => setStep(1)}>
                جرّب النشر
                <ArrowLeft size={19} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <div className="cr-welcome-text">
              <span className="cr-tag practice">
                <FlaskConical size={14} aria-hidden="true" />
                تدريب
              </span>
              <h2 id="cr-welcome-title" ref={heading} tabIndex={-1}>
                اكتب، راجع، انشر
              </h2>
              <p>الشاشة الكبيرة مسودتك أنت. والصغيرة ما يراه الطلاب، ولا تتغير إلا عندما تنشر.</p>
            </div>
            <PracticeStudio onPublished={() => setPublished(true)} />
            <div className="cr-welcome-next">
              <button
                type="button"
                className={'cr-btn' + (published ? ' primary' : '')}
                onClick={() => setStep(2)}
              >
                {published ? 'رائع، التالي' : 'التالي'}
                <ArrowLeft size={18} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
        {step === 2 && (
          <div className="cr-welcome-text last">
            <h2 id="cr-welcome-title" ref={heading} tabIndex={-1}>
              {published ? 'عرفت أهم ما في اللوحة' : 'لوحتك جاهزة'}
            </h2>
            <p>
              اللوحة الحقيقية تعمل بالطريقة نفسها: مسودة كبيرة، وشاشة صغيرة تعرض ما على التلفاز
              الآن. خذ جولة من دقيقة لتعرف مكان كل شيء، أو ابدأ مباشرة.
            </p>
            <div className="cr-welcome-choices">
              <button type="button" className="cr-btn primary big" onClick={onTour}>
                <Compass size={19} aria-hidden="true" />
                أرني اللوحة
              </button>
              <button type="button" className="cr-btn big" onClick={() => onClose('done')}>
                ابدأ العمل الآن
              </button>
            </div>
            <small>تجد هذه البداية والجولة دائمًا في قائمة حسابك.</small>
          </div>
        )}
      </div>
    </dialog>
  );
}
