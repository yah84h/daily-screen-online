import { useAdmin } from './store';
import { designCanvases } from './navigation';
import { DisplayModes } from './DisplayModes';
import { TemplateTab } from './TemplateTab';
import { LoopTab } from './LoopTab';
import { CustomDaysEditor } from './CustomDaysEditor';

/**
 * «التصميم»: one workspace. The mode band says what this screen shows; below it, one canvas at a
 * time with its element inspector. Switching canvas only changes what you are editing here (the
 * draft design is shared in the store and survives the switch); nothing is saved or applied.
 * The old tab ids open the matching canvas, so earlier deep links keep working.
 */
export function DesignWorkspace() {
  const { tab, setTab, data, template, templateDirty } = useAdmin();
  const mode = data?.screen.template.displayMode || template.displayMode || 'daily';
  const canvas = tab === 'طريقة العرض' ? (mode === 'loop' ? 'خلفية الحصص' : 'القوالب') : tab;
  return (
    <div className="cs-design">
      <DisplayModes />
      <section className="cs-canvas-studio" aria-labelledby="cs-canvas-title">
        <div className="cs-canvas-bar">
          <h2 id="cs-canvas-title">اللوحات</h2>
          <div className="cs-canvas-switch" role="group" aria-label="لوحة التصميم">
            {designCanvases.map((item) => (
              <button
                key={item.tab}
                type="button"
                aria-pressed={canvas === item.tab}
                onClick={() => setTab(item.tab)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className={'studio-draft-tag' + (templateDirty ? ' changed' : '')}>
            {templateDirty ? 'تعديلات تصميم غير محفوظة' : 'التصميم محفوظ'}
          </span>
        </div>
        {canvas === 'القوالب' && <TemplateTab />}
        {canvas === 'خلفية الحصص' && <LoopTab />}
        {canvas === 'المناسبات' && data && <CustomDaysEditor key={data.screen.id} />}
      </section>
    </div>
  );
}
