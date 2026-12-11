import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { CircleHelp, Compass, FlaskConical, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import type { Tab } from './store';
import { helpTopics, topicForTab, type HelpTopicId } from './pageHelpTopics';
import '@/web/page-help.css';

// Practice demos load only when someone opens the help.
const PracticeDemo = lazy(() =>
  import('./PracticeDemos').then((m) => ({ default: m.PracticeDemo })),
);

const digits = (n: number) => n.toLocaleString('ar');

/**
 * «تعرّف على هذه الصفحة»: always-available, page-specific help with an optional practice area.
 * Opens only on request (native modal dialog: the page behind is inert, Escape closes, focus
 * returns to the button). Reads content only; practice demos never touch real data.
 */
export function PageHelp({ tab, onTour }: { tab: Tab; onTour: () => void }) {
  const { permissions } = useAuth();
  const topics = helpTopics(permissions);
  const initial = topicForTab(tab);
  const [open, setOpen] = useState<HelpTopicId | null>(null);
  // Bumped on every trigger press so the dialog opens even if a previous close event is still
  // pending (state would otherwise look unchanged and showModal() would be skipped).
  const [opened, setOpened] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const topic = topics.find((t) => t.id === open);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (open) {
      el.scrollTop = 0;
      title.current?.focus({ preventScroll: true });
    }
  }, [open, opened]);

  // Leaving the page (e.g. via the rail) closes the help.
  useEffect(() => () => dialog.current?.close(), []);
  useEffect(() => {
    if (dialog.current?.open) dialog.current.close();
  }, [tab]);

  if (!initial || !topics.some((t) => t.id === initial)) return null;
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="ds-help-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(initial);
          setOpened((n) => n + 1);
        }}
      >
        <CircleHelp size={17} aria-hidden="true" />
        تعرّف على هذه الصفحة
      </button>
      <dialog
        ref={dialog}
        className="ds-help"
        dir="rtl"
        aria-labelledby="ds-help-title"
        onClose={() => {
          // A late close event from an earlier session must not empty a reopened dialog.
          if (dialog.current?.open) return;
          setOpen(null);
          trigger.current?.focus({ preventScroll: true });
        }}
        // A click on the backdrop lands on the dialog element itself.
        onClick={(event) => event.target === event.currentTarget && close()}
      >
        {topic && (
          <div className="ds-help-body">
            <header className="ds-help-head">
              <div>
                <p className="ds-help-eyebrow">تعرّف على هذه الصفحة</p>
                <h2 id="ds-help-title" ref={title} tabIndex={-1}>
                  {topic.title}
                </h2>
              </div>
              <button type="button" className="ds-help-close" aria-label="إغلاق" onClick={close}>
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <p className="ds-help-intro">{topic.intro}</p>
            <ol className="ds-help-steps">
              {topic.steps.map((step, i) => (
                <li key={step}>
                  <span aria-hidden="true">{digits(i + 1)}</span>
                  {step}
                </li>
              ))}
            </ol>
            {topic.practice && (
              <section
                className="ds-practice"
                aria-labelledby="ds-practice-title"
                data-practice={topic.practice}
              >
                <div className="ds-practice-head">
                  <h3 id="ds-practice-title">جرّب بنفسك</h3>
                  <span className="ds-practice-label">
                    <FlaskConical size={14} aria-hidden="true" />
                    وضع التدريب
                  </span>
                </div>
                <p className="ds-practice-note">
                  مساحة تدريب فقط: لا يُحفظ أو يُنشر أو يُرفع شيء، ولا تتغير أي شاشة حقيقية.
                </p>
                <Suspense fallback={<p className="ds-practice-note">جارٍ تجهيز التدريب…</p>}>
                  <PracticeDemo key={topic.id} kind={topic.practice} />
                </Suspense>
              </section>
            )}
            <nav className="ds-help-topics" aria-label="مواضيع المساعدة">
              <h3>مواضيع أخرى</h3>
              <ul>
                {topics.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      aria-current={t.id === topic.id ? 'true' : undefined}
                      onClick={() => setOpen(t.id)}
                    >
                      {t.label}
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="ds-help-tour"
                onClick={() => {
                  close();
                  onTour();
                }}
              >
                <Compass size={16} aria-hidden="true" />
                الجولة التعريفية
              </button>
            </nav>
          </div>
        )}
      </dialog>
    </>
  );
}
