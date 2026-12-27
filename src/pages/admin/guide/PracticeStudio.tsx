import { useRef, useState } from 'react';
import { Check, Send } from 'lucide-react';

/*
 * The welcome's practice studio. SANDBOX ONLY, like PracticeDemos.tsx: everything lives in local
 * React state and disappears with the dialog. Nothing here may import the admin store, the API,
 * auth, storage or anything that talks to a real screen (tests/onboarding-browser.mjs checks it).
 */

const scenes = [
  { id: 'dawn', name: 'شروق', ground: '#12324b', ink: '#fff7e6' },
  { id: 'garden', name: 'حديقة', ground: '#123c31', ink: '#eefbf3' },
  { id: 'space', name: 'فضاء', ground: '#2a2350', ink: '#f4f0ff' },
] as const;
type Scene = (typeof scenes)[number]['id'];
type Message = { title: string; scene: Scene };

const ideas = ['صباح الخير يا أبطال', 'بالتوفيق في الاختبارات', 'لقاؤنا في الساحة'];
export const firstMessage: Message = { title: 'أهلًا بكم', scene: 'dawn' };

/** Flat drawings, so the practice needs no image files or network. */
function Drawing({ scene }: { scene: Scene }) {
  if (scene === 'dawn')
    return (
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="58" r="26" fill="#f4c35a" />
        <path d="M0 78c20-14 40-14 60 0s40 14 60 0v42H0z" fill="#1e5277" />
        <path d="M0 94c20-10 40-10 60 0s40 10 60 0v26H0z" fill="#2f74a3" />
      </svg>
    );
  if (scene === 'garden')
    return (
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <path d="M58 112V52h5v60z" fill="#e9d8a6" />
        <path d="M60 74C32 74 24 54 24 38c22 0 36 12 36 36z" fill="#58b77f" />
        <path d="M62 60c0-22 14-34 36-34 0 20-10 34-36 34z" fill="#8bd3a0" />
        <path d="M18 104h84v16H18z" fill="#0b2b23" />
      </svg>
    );
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="26" cy="28" r="2.4" fill="#fff" />
      <circle cx="96" cy="22" r="1.8" fill="#fff" />
      <circle cx="102" cy="74" r="2.4" fill="#fff" />
      <circle cx="20" cy="82" r="1.8" fill="#fff" />
      <circle cx="60" cy="60" r="25" fill="#f08f6c" />
      <path
        d="M20 70c18 12 62-2 80-22"
        fill="none"
        stroke="#f7d9a8"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PracticeScreen({ message }: { message: Message }) {
  const scene = scenes.find((item) => item.id === message.scene)!;
  return (
    <div className="cr-demo" style={{ background: scene.ground, color: scene.ink }}>
      <p>{message.title || '…'}</p>
      <Drawing scene={message.scene} />
    </div>
  );
}

/** Write, look, publish: the panel's whole idea on two pretend monitors. */
export function PracticeStudio({ onPublished }: { onPublished: () => void }) {
  const [draft, setDraft] = useState<Message>({ title: '', scene: 'garden' });
  const [air, setAir] = useState<Message>(firstMessage);
  const [state, setState] = useState<'writing' | 'sending' | 'done'>('writing');
  const [touched, setTouched] = useState(false);
  const big = useRef<HTMLDivElement>(null);
  const small = useRef<HTMLDivElement>(null);
  const change = (patch: Partial<Message>) => {
    setTouched(true);
    setState('writing');
    setDraft((value) => ({ ...value, ...patch }));
  };
  const publish = async () => {
    setState('sending');
    const from = big.current?.getBoundingClientRect();
    const to = small.current?.getBoundingClientRect();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (from && to && big.current && !calm) {
      const ghost = big.current.cloneNode(true) as HTMLElement;
      ghost.classList.add('ghost');
      big.current.after(ghost);
      const flight = ghost.animate(
        [
          { transform: 'none' },
          {
            transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`,
          },
        ],
        { duration: 700, easing: 'cubic-bezier(0.5, 0, 0.15, 1)', fill: 'forwards' },
      );
      await Promise.race([
        flight.finished.catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 1100)),
      ]);
      ghost.remove();
    }
    setAir(draft);
    setState('done');
    onPublished();
  };
  const ready = !!draft.title.trim();
  return (
    <div className="cr-try">
      <div className="cr-try-set">
        <figure className="cr-try-draft">
          <div className="cr-try-glass" ref={big}>
            <PracticeScreen message={ready ? draft : { ...draft, title: 'اكتب رسالتك' }} />
          </div>
          <figcaption>مسودتك</figcaption>
        </figure>
        <figure className={'cr-try-air' + (state === 'done' ? ' landed' : '')}>
          <div className="cr-try-glass" ref={small}>
            <PracticeScreen message={air} />
          </div>
          <figcaption>
            <i aria-hidden="true" />
            تلفاز التدريب
          </figcaption>
        </figure>
      </div>
      <div className="cr-try-tools">
        <label htmlFor="cr-try-title">رسالتك</label>
        <input
          id="cr-try-title"
          value={draft.title}
          maxLength={40}
          placeholder="مثال: صباح الخير يا أبطال"
          onChange={(event) => change({ title: event.target.value })}
        />
        <div className="cr-try-ideas" role="group" aria-label="رسائل جاهزة للتجربة">
          {ideas.map((title) => (
            <button key={title} type="button" onClick={() => change({ title })}>
              {title}
            </button>
          ))}
        </div>
        <div className="cr-try-scenes" role="group" aria-label="الصورة">
          {scenes.map((scene) => (
            <button
              key={scene.id}
              type="button"
              aria-pressed={draft.scene === scene.id}
              aria-label={scene.name}
              style={{ background: scene.ground }}
              onClick={() => change({ scene: scene.id })}
            >
              <Drawing scene={scene.id} />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="cr-btn primary cr-publish"
          disabled={!ready || state !== 'writing'}
          onClick={() => void publish()}
        >
          {state === 'done' ? (
            <Check size={19} aria-hidden="true" />
          ) : (
            <Send size={19} aria-hidden="true" />
          )}
          {state === 'done' ? 'ظهرت على التلفاز' : 'نشر على الشاشة'}
        </button>
        <p className="cr-note" role="status">
          {state === 'done'
            ? 'وصلت! غيّر الرسالة وانشر مرة أخرى إن أردت.'
            : ready && touched
              ? 'لاحظ: التلفاز ما زال على حاله. اضغط «نشر» لترسلها إليه.'
              : 'اكتب رسالة، أو اختر واحدة جاهزة.'}
        </p>
      </div>
    </div>
  );
}
