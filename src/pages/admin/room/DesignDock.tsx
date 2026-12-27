import type { ReactNode } from 'react';
import { Check, Loader2, Pencil, Save } from 'lucide-react';
import { useAdmin } from '../store';
import { useStageHidden } from './PublishDock';

/** Design's counterpart of the publish dock: one save, with a live thumbnail on phones. */
export function DesignDock({
  label,
  disabled,
  onSave,
  preview,
}: {
  label: string;
  disabled?: boolean;
  onSave: () => void;
  preview: ReactNode;
}) {
  const { data, busy, templateDirty } = useAdmin();
  const hidden = useStageHidden();
  return (
    <div
      className={'cr-dock' + (templateDirty ? ' changed' : '') + (hidden ? ' away' : '')}
      role="group"
      aria-label="حفظ التصميم"
    >
      {hidden && (
        <span className="cr-dock-thumb" aria-hidden="true" inert>
          {preview}
        </span>
      )}
      <div className="cr-dock-state" role="status">
        <span className="cr-dock-icon" aria-hidden="true">
          {templateDirty ? <Pencil size={19} /> : <Check size={19} />}
        </span>
        <span>
          <b>{templateDirty ? 'تعديلات تصميم غير محفوظة' : 'التصميم محفوظ'}</b>
          <small>يصل إلى «{data?.screen.name}» عند الحفظ</small>
        </span>
      </div>
      <div className="cr-dock-actions">
        <button
          type="button"
          className="cr-btn primary cr-publish"
          disabled={busy || !data || disabled}
          onClick={onSave}
        >
          {busy ? (
            <Loader2 size={19} className="ds-spin" aria-hidden="true" />
          ) : (
            <Save size={19} aria-hidden="true" />
          )}
          {label}
        </button>
      </div>
    </div>
  );
}
