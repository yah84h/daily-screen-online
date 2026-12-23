import { Award, Clock, Image as ImageIcon } from 'lucide-react';
import { recognitionOf } from '@/lib/loop';
import { layoutOrder, loopLayout, loopParts, mixLayoutId, type LoopPart } from '@/lib/loopLayouts';
import type { Template } from '@/lib/types';
import { useAdmin } from '../admin/store';

const parts: Record<LoopPart, { name: string; icon: typeof Clock }> = {
  photo: { name: 'الصورة', icon: ImageIcon },
  clock: { name: 'الوقت', icon: Clock },
  board: { name: 'المتصدرون', icon: Award },
};
const buttons: LoopPart[] = ['photo', 'clock', 'board'];

/** What this template really shows now, in its order from the left. */
function shownParts(t: Partial<Template>): LoopPart[] {
  const hidden = t.loopHidden || [];
  return layoutOrder(loopLayout(t.loopLayout)).filter(
    (key) =>
      !hidden.includes(key) &&
      !(key === 'photo' && t.loopHidePhoto) &&
      !(key === 'board' && !recognitionOf(t).enabled),
  );
}

/** Shows exactly these parts (default: the ones already visible) in a balanced layout. */
export function withLoopMix<T extends Partial<Template>>(t: T, chosen?: LoopPart[]): T {
  const visible = chosen || shownParts(t);
  const order: LoopPart[] = visible.length ? visible : ['clock'];
  return {
    ...t,
    loopLayout: mixLayoutId(order),
    loopPositions: undefined,
    loopHidePhoto: !order.includes('photo'),
    loopHidden: t.loopHidden?.filter((key) => !loopParts.includes(key as LoopPart)),
    recognition: order.includes('board') ? { ...recognitionOf(t), enabled: true } : t.recognition,
  };
}

const orders = (keys: LoopPart[]): LoopPart[][] =>
  keys.length < 2
    ? [keys]
    : keys.flatMap((key) => orders(keys.filter((k) => k !== key)).map((rest) => [key, ...rest]));

/** Clock and classes, simple mode: which parts show, then where each one sits. */
export function LoopMix() {
  const { template, setTemplate, content, busy } = useAdmin();
  const shown = shownParts(template);
  const choose = (order: LoopPart[]) => setTemplate((t) => withLoopMix(t, order));
  const board = recognitionOf(template);
  const emptyBoard =
    shown.includes('board') &&
    board.source !== 'qudrat-pro' &&
    !board.students.some((student) => student.name.trim());
  const current = mixLayoutId(shown);
  return (
    <div className="sm-mix">
      <h3 id="sm-parts">ماذا يظهر؟</h3>
      <div className="sm-parts" role="group" aria-labelledby="sm-parts">
        {buttons.map((key) => {
          const { name, icon: Icon } = parts[key];
          const on = shown.includes(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              // At least one part always stays.
              disabled={busy || (on && shown.length === 1)}
              onClick={() => choose(on ? shown.filter((k) => k !== key) : [...shown, key])}
            >
              <Icon size={18} aria-hidden="true" />
              {name}
            </button>
          );
        })}
      </div>
      {shown.length > 1 && (
        <>
          <h3 id="sm-orders">المكان</h3>
          <div
            className="sm-orders"
            data-count={shown.length}
            role="group"
            aria-labelledby="sm-orders"
            dir="ltr"
          >
            {orders(buttons.filter((key) => shown.includes(key))).map((order) => (
              <button
                key={order.join()}
                type="button"
                aria-label={'من اليسار: ' + order.map((key) => parts[key].name).join('، ثم ')}
                aria-pressed={template.loopLayout === current && mixLayoutId(order) === current}
                disabled={busy}
                onClick={() => choose(order)}
              >
                {order.map((key) => {
                  const Icon = parts[key].icon;
                  return (
                    <span key={key} className={key}>
                      <Icon size={16} aria-hidden="true" />
                    </span>
                  );
                })}
              </button>
            ))}
          </div>
        </>
      )}
      {shown.includes('photo') && !content.image && (
        <p className="sm-hint">اختر صورة من الأعلى لتظهر.</p>
      )}
      {emptyBoard && (
        <p className="sm-hint">لا يوجد طلاب في لوحة المتصدرين بعد. أضفهم من الوضع الكامل.</p>
      )}
    </div>
  );
}
