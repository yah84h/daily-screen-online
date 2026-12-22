import { CalendarPlus, Monitor, Save, Send } from 'lucide-react';
import * as api from '@/lib/api';
import { mediaSlideshowOf } from '@/lib/slideshow';
import { useAdmin } from '../store';

/** Whether the draft has enough content to publish in the current display mode. */
export function useReadyToPublish() {
  const { content, template } = useAdmin();
  const mode = template.displayMode || 'daily';
  return mode === 'presentation'
    ? !!content.presentation?.slides.length
    : mode === 'slideshow'
      ? !!mediaSlideshowOf(template).images.length
      : mode === 'media'
        ? !!(
            content.fullMedia ||
            (content.videoPlaylist?.enabled && content.videoPlaylist.items.length)
          )
        : !!content.title.trim();
}

/**
 * Save draft / schedule / publish. Publishing is always an explicit action on the selected
 * screen. `draftOnly` (a live presentation on this screen): saving the draft only, never
 * publishing or scheduling. `schedule` adds «جدولة المحتوى» (Today's daily content only).
 */
export function PublishBar({
  draftOnly = false,
  schedule = true,
}: {
  draftOnly?: boolean;
  schedule?: boolean;
}) {
  const { data, content, dirty, templateDirty, busy, publishScreen, run, setModal } = useAdmin();
  const ready = useReadyToPublish();
  return (
    <div className="studio-publish-bar">
      <div className="studio-publish-status">
        <span className="studio-publish-icon" aria-hidden="true">
          <Monitor size={20} />
        </span>
        <div>
          <b>{data?.screen.name || 'شاشتك'}</b>
          <small>
            {draftOnly
              ? 'العرض التقديمي مستمر؛ تُحفظ المسودة فقط'
              : dirty || templateDirty
                ? 'تعديلات غير منشورة'
                : 'لا تعديلات جديدة على المسودة'}
          </small>
        </div>
      </div>
      <div className="studio-publish-actions">
        <button
          className="button white"
          aria-label="حفظ المسودة"
          disabled={!data || busy}
          onClick={() => run(() => api.saveDraft(data!.screen.id, content), 'تم حفظ المسودة.')}
        >
          <Save size={17} aria-hidden="true" />
          <span className="cs-long">حفظ المسودة</span>
          <span className="cs-short" aria-hidden="true">
            حفظ
          </span>
        </button>
        {!draftOnly && schedule && (
          <button
            className="button white"
            aria-label="جدولة المحتوى"
            disabled={!data || busy}
            onClick={() => setModal('schedule')}
          >
            <CalendarPlus size={17} aria-hidden="true" />
            <span className="cs-long">جدولة المحتوى</span>
            <span className="cs-short" aria-hidden="true">
              جدولة
            </span>
          </button>
        )}
        {!draftOnly && (
          <button
            className="button primary"
            data-tour="publish"
            disabled={!data || busy || !ready}
            onClick={publishScreen}
          >
            <Send size={18} />
            {busy ? 'جارٍ الحفظ…' : 'نشر على الشاشة'}
          </button>
        )}
      </div>
    </div>
  );
}
