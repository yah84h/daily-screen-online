import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Check, Loader2, Pencil, Presentation, Save, Send, Tv } from 'lucide-react';
import * as api from '@/lib/api';
import { useAdmin } from '../store';
import { useReadyToPublish } from '../studio/PublishBar';
import { useRoom } from './context';
import { MiniTv } from './Tv';
import { ago } from './words';

const phone = '(max-width: 819px)';

/** True on phones once the big monitor has scrolled out of view. */
export function useStageHidden() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(phone);
    const stage = document.querySelector('.cr-stage .cr-tv');
    if (!stage) return;
    const observer = new IntersectionObserver(([entry]) => {
      setHidden(query.matches && !entry.isIntersecting);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);
  return hidden;
}

/**
 * Save, schedule, publish: under the monitor on wide screens, one bar above the navigation on
 * phones, where a live thumbnail of the draft replaces the monitor once it scrolls away.
 * `draftOnly` (a presentation is running): the draft can only be saved. `later` offers scheduling.
 */
export function PublishDock({
  draftOnly = false,
  later = true,
}: {
  draftOnly?: boolean;
  later?: boolean;
}) {
  const { data, content, template, dirty, templateDirty, busy, run } = useAdmin();
  const { publish, schedule, landed } = useRoom();
  const ready = useReadyToPublish();
  const hidden = useStageHidden();
  const changed = dirty || templateDirty;
  const [working, setWorking] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const send = async () => {
    setWorking(true);
    await publish();
    if (alive.current) setWorking(false);
  };
  const [Icon, title, note] = draftOnly
    ? ([Presentation, 'العرض مستمر على الشاشة', 'تُحفظ المسودة فقط، ولا يتوقف العرض'] as const)
    : changed
      ? ([Pencil, 'تعديلات غير منشورة', 'لا تصل إلى التلفاز حتى تنشر'] as const)
      : data?.current
        ? ([
            landed ? Check : Tv,
            landed ? 'نُشر على الشاشة' : 'لا تعديلات جديدة',
            'آخر نشر ' + ago(data.current.created_at),
          ] as const)
        : ([Tv, 'لم تنشر شيئًا بعد', 'اكتب رسالتك ثم اضغط نشر'] as const);
  return (
    <div
      className={'cr-dock' + (changed ? ' changed' : '') + (hidden ? ' away' : '')}
      role="group"
      aria-label="الحفظ والنشر"
      data-tour="publish"
    >
      {hidden && !draftOnly && (
        <span className="cr-dock-thumb" data-fly-from="">
          <MiniTv content={content} template={template} school={data?.school} />
        </span>
      )}
      <div className="cr-dock-state" role="status">
        <span className="cr-dock-icon" aria-hidden="true">
          <Icon size={19} />
        </span>
        <span>
          <b>{title}</b>
          <small className="ds-last-publish">{note}</small>
        </span>
      </div>
      <div className="cr-dock-actions">
        <button
          type="button"
          className="cr-btn"
          aria-label="حفظ المسودة"
          title="حفظ المسودة"
          aria-keyshortcuts="Control+S Meta+S"
          disabled={!data || busy}
          onClick={() => run(() => api.saveDraft(data!.screen.id, content), 'تم حفظ المسودة.')}
        >
          <Save size={18} aria-hidden="true" />
          <span>حفظ</span>
        </button>
        {!draftOnly && later && (
          <button
            type="button"
            className="cr-btn"
            aria-label="جدولة المحتوى"
            title="انشرها في يوم قادم"
            disabled={!data || busy}
            onClick={() => schedule()}
          >
            <CalendarPlus size={18} aria-hidden="true" />
            <span>جدولة</span>
          </button>
        )}
        {!draftOnly && (
          <button
            type="button"
            className="cr-btn primary cr-publish"
            disabled={!data || busy || !ready}
            title={
              ready
                ? undefined
                : template.displayMode === 'exam'
                  ? 'اكتب مادة لجنة واحدة على الأقل'
                  : 'أضف عنوانًا أو وسائط أولًا'
            }
            onClick={() => void send()}
          >
            {working ? (
              <Loader2 size={19} className="ds-spin" aria-hidden="true" />
            ) : (
              <Send size={19} aria-hidden="true" />
            )}
            {working ? 'جارٍ النشر…' : 'نشر على الشاشة'}
          </button>
        )}
      </div>
    </div>
  );
}
