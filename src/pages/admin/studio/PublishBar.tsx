import { Monitor, Save, Send } from 'lucide-react';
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
 * Save draft / publish. Publishing is always an explicit action on the selected screen.
 * `draftOnly` (a live presentation on this screen): saving the draft only, never publishing.
 */
export function PublishBar({ draftOnly = false }: { draftOnly?: boolean }) {
  const { data, content, dirty, templateDirty, busy, publishScreen, run } = useAdmin();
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
          disabled={!data || busy}
          onClick={() => run(() => api.saveDraft(data!.screen.id, content), 'تم حفظ المسودة.')}
        >
          <Save size={17} />
          حفظ المسودة
        </button>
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
