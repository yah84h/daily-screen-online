import { useEffect, useRef } from 'react';
import { Timer } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { CustomDaysEditor } from '../CustomDaysEditor';
import { LoopTab } from '../LoopTab';
import { designCanvases } from '../navigation';
import { RotationEditor } from '../RotationEditor';
import { TemplateTab } from '../TemplateTab';
import { useAdmin } from '../store';
import { FoldCard, Switch } from './Card';
import { DesignDock } from './DesignDock';
import { ExamDesign } from './ExamDesign';
import { ModeChooser } from './Modes';
import { TvFrame } from './Tv';
import { Stage } from './Stage';

/**
 * «التصميم»: what the screen shows, and the look of each design. Switching between them only
 * changes what you are editing here: the draft design is shared in the store and survives it.
 */
export function Design() {
  const { tab, setTab, data } = useAdmin();
  const canvases = useRef<HTMLDivElement>(null);
  // Phones scroll this row sideways: keep the open design's button in sight.
  useEffect(() => {
    const row = canvases.current;
    const open = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !open) return;
    const frame = row.getBoundingClientRect();
    const button = open.getBoundingClientRect();
    row.scrollLeft += button.left + button.width / 2 - (frame.left + frame.width / 2);
  }, [tab]);
  return (
    <div className="cr-design">
      <div
        ref={canvases}
        className="cr-segments cr-canvases"
        role="group"
        aria-label="لوحة التصميم"
      >
        {designCanvases.map((item) => (
          <button
            key={item.tab}
            type="button"
            aria-pressed={tab === item.tab}
            onClick={() => setTab(item.tab)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'طريقة العرض' && <Modes />}
      {tab === 'القوالب' && <TemplateTab />}
      {tab === 'خلفية الحصص' && <LoopTab />}
      {tab === 'تصميم الاختبارات' && <ExamDesign />}
      {tab === 'المناسبات' && data && <CustomDaysEditor key={data.screen.id} />}
    </div>
  );
}

function Modes() {
  const { template, setTemplate, busy, data, content, saveDesign } = useAdmin();
  const rotating = !!template.rotation?.enabled;
  const preview = <Screen content={content} template={template} school={data?.school} />;
  return (
    <div className="cr-studio">
      <Stage label="معاينة التصميم">
        <TvFrame glow={template.background}>{preview}</TvFrame>
        <DesignDock
          label="حفظ إعدادات التشغيل"
          preview={preview}
          onSave={() => void saveDesign()}
        />
      </Stage>
      <section className="cr-panel" aria-label="نوع العرض والتشغيل">
        <div className="cr-panel-head">
          <h2>ماذا تعرض الشاشة؟</h2>
          <p>يُطبَّق اختيارك مباشرة على «{data?.screen.name}» فقط.</p>
        </div>
        <ModeChooser />
        <FoldCard
          id="design-running"
          title="أثناء التشغيل"
          icon={Timer}
          value={rotating ? 'التناوب مع لوحة التميز يعمل' : 'التناوب وانتقال الشعار'}
        >
          <Switch
            label="انتقال بشعار المدرسة"
            hint="حركة قصيرة بالشعار عند التبديل بين أنواع العرض."
            checked={template.modeTransitions !== false}
            disabled={busy || !data}
            onChange={(on) => setTemplate((t) => ({ ...t, modeTransitions: on }))}
          />
          <RotationEditor />
        </FoldCard>
      </section>
    </div>
  );
}
