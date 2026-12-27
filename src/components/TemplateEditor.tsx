import { SavedLayouts } from '@/pages/admin/SavedLayouts';
import { loopPalettePresets } from '@/lib/loopAppearance';
import { SlideshowEditor } from '@/pages/admin/SlideshowEditor';
import React, { useRef, useState } from 'react';
import {
  Move,
  Undo2,
  Upload,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Maximize2,
} from 'lucide-react';
import { arrangementLayouts } from '@/lib/layouts';
import { useRequestedSection } from '@/pages/admin/room/context';
import { DesignDock } from '@/pages/admin/room/DesignDock';
import { Sections } from '@/pages/admin/room/Sections';
import { Stage } from '@/pages/admin/room/Stage';

const sections = [
  { id: 'ready', title: 'توزيع العناصر', hint: 'أماكن الصورة والكلمات، وتوزيعاتك المحفوظة' },
  { id: 'colors', title: 'ألوان جاهزة', hint: 'غيّر الألوان بضغطة' },
  { id: 'text', title: 'النص', hint: 'الخط والحجم والمحاذاة والتاريخ' },
  { id: 'image', title: 'الصورة', hint: 'حجمها ومكانها وزواياها' },
  { id: 'school', title: 'المدرسة', hint: 'حجم الاسم والشعار ومكانهما' },
  { id: 'background', title: 'الخلفية والمؤثرات', hint: 'ألوان دقيقة وصور متتابعة خلف النص' },
];
const clamp = (x: number, min: number, max: number) =>
  Math.round(Math.max(min, Math.min(max, x)) * 10) / 10;
export default function TemplateEditor({
  template: t,
  onChange,
  preview,
  onSave,
  upload,
  busy,
}: {
  template: any;
  onChange: (t: any) => void;
  preview: React.ReactNode;
  onSave: () => void;
  upload: (key: string) => void;
  busy: boolean;
}) {
  const [panel, setPanel] = useState('ready');
  const [element, setElement] = useState('text');
  const [drag, setDrag] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const canvas = useRef<HTMLDivElement>(null);
  const gesture = useRef<any>(null);
  const open = (id: string) => {
    setPanel(id);
    if (['text', 'image', 'school'].includes(id)) setElement(id);
  };
  useRequestedSection((id) => sections.some((item) => item.id === id) && open(id));
  const change = (patch: any) => {
    setHistory((h) => [...h.slice(-19), t]);
    onChange({ ...t, ...patch });
  };
  const keys = (who: string): [string, string, string, string | null] =>
    who === 'image'
      ? ['imageX', 'imageY', 'imageW', 'imageH']
      : who === 'school'
        ? ['schoolX', 'schoolY', 'schoolW', null]
        : ['textX', 'textY', 'textW', null];
  function begin(e: React.PointerEvent, who: string, resize = false) {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setElement(who);
    setPanel(who);
    setHistory((h) => [...h.slice(-19), t]);
    gesture.current = {
      x: e.clientX,
      y: e.clientY,
      rect: canvas.current!.getBoundingClientRect(),
      origin: { ...t },
      keys: keys(who),
      resize,
      who,
    };
  }
  function move(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g) return;
    const dx = ((e.clientX - g.x) / g.rect.width) * 100;
    const dy = ((e.clientY - g.y) / g.rect.height) * 100;
    const [x, y, w, h] = g.keys;
    const v = { ...g.origin };
    if (g.resize) {
      v[w] = clamp(g.origin[w] + dx, 10, 100 - g.origin[x]);
      if (h) v[h] = clamp(g.origin[h] + dy, 10, 94 - g.origin[y]);
    } else {
      v[x] = clamp(g.origin[x] + dx, 0, 100 - g.origin[w]);
      v[y] = clamp(
        g.origin[y] + dy,
        0,
        g.who === 'image' ? 94 - g.origin.imageH : g.who === 'school' ? 82 : 70,
      );
    }
    onChange(v);
  }
  function nudge(dx: number, dy: number) {
    const [x, y, w, h] = keys(element);
    change({
      [x]: clamp(t[x] + dx, 0, 100 - t[w]),
      [y]: clamp(t[y] + dy, 0, h ? 94 - t[h] : element === 'school' ? 82 : 70),
    });
  }
  const range = (label: string, key: string, min: number, max: number, step = 0.1) => (
    <label>
      {label}
      <span className="range-value" dir="ltr">
        {t[key]}
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={t[key]}
        onChange={(e) => change({ [key]: +e.target.value })}
      />
    </label>
  );
  return (
    <div className="cr-studio">
      <Stage label="معاينة التصميم">
        <div className="cr-tv" style={{ '--cr-glow': t.background } as React.CSSProperties}>
          <div
            ref={canvas}
            className={'cr-tv-glass touch-canvas ' + (drag ? 'drag-enabled' : '')}
            onPointerMove={move}
            onPointerUp={() => (gesture.current = null)}
            onPointerCancel={() => (gesture.current = null)}
            onLostPointerCapture={() => (gesture.current = null)}
          >
            {preview}
            {drag &&
              ['text', 'image', 'school'].map((who) => {
                const [x, y, w, h] = keys(who);
                return (
                  <div
                    key={who}
                    className={'element-box ' + (element === who ? 'selected' : '')}
                    style={{
                      left: t[x] + '%',
                      top: t[y] + '%',
                      width: t[w] + '%',
                      height: (h ? t[h] : who === 'school' ? 14 : 43) + '%',
                    }}
                    onPointerDown={(e) => begin(e, who)}
                  >
                    <span>{who === 'text' ? 'النص' : who === 'image' ? 'الصورة' : 'المدرسة'}</span>
                    <button
                      aria-label={
                        'تغيير حجم ' +
                        (who === 'image' ? 'الصورة' : who === 'text' ? 'النص' : 'اسم المدرسة')
                      }
                      onPointerDown={(e) => begin(e, who, true)}
                    >
                      <Maximize2 size={16} />
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
        <div className="cr-canvas-tools">
          <button
            type="button"
            className="cr-btn"
            aria-pressed={drag}
            onClick={() => setDrag(!drag)}
          >
            <Move size={17} />
            {drag ? 'إنهاء التحريك' : 'تحريك باللمس'}
          </button>
          <button
            type="button"
            className="cr-btn"
            disabled={!history.length}
            onClick={() => {
              onChange(history.at(-1));
              setHistory((h) => h.slice(0, -1));
            }}
          >
            <Undo2 size={17} />
            تراجع
          </button>
          <small>
            {drag ? 'اسحب العنصر، أو اسحب زاويته لتغيير حجمه.' : 'حرّك العناصر بإصبعك فوق الشاشة.'}
          </small>
        </div>
        <DesignDock
          label="حفظ القالب"
          disabled={busy || !t.schoolName.trim()}
          onSave={onSave}
          preview={preview}
        />
      </Stage>
      <section className="cr-panel" aria-label="إعدادات التصميم">
        <Sections label="عناصر القالب" items={sections} active={panel} onChange={open}>
          {panel === 'ready' ? (
            <>
              <SavedLayouts mode="daily" />
              <h3>أين تحب أن تكون الصورة والكلمات؟</h3>
              <p className="hint">
                ٨ توزيعات جاهزة. نغيّر المواقع والأحجام فقط ونحافظ على ألوانك وصورك وهوية المدرسة.
              </p>
              <div className="layout-grid">
                {arrangementLayouts.map((l) => (
                  <button className="layout-option" key={l.name} onClick={() => change(l.patch)}>
                    <div
                      className="layout-mini"
                      style={{ background: t.background, color: t.color }}
                    >
                      <i
                        style={{
                          left: l.patch.imageX + '%',
                          top: l.patch.imageY + '%',
                          width: l.patch.imageW + '%',
                          height: l.patch.imageH + '%',
                          background: t.accent,
                        }}
                      />
                      <span
                        style={{
                          left: l.patch.textX + '%',
                          top: l.patch.textY + '%',
                          width: l.patch.textW + '%',
                          fontSize: (l.patch.fontSize / 100) * 7 + 'cqw',
                        }}
                      >
                        العلم
                        <br />
                        مستقبلنا
                      </span>
                    </div>
                    <b>{l.name}</b>
                    <small>{l.description}</small>
                  </button>
                ))}
              </div>
            </>
          ) : panel === 'colors' ? (
            <>
              <h3>نفس التوزيع، بروح مختلفة.</h3>
              <p className="hint">
                تغيّر هذه الاختيارات الألوان فقط، وتحافظ على مواقع الصور والنصوص.
              </p>
              <div className="layout-grid">
                {loopPalettePresets
                  .map((p) => ({
                    name: p.name,
                    description: 'لوحة ألوان جاهزة',
                    patch: {
                      background: p.colors.background,
                      color: p.colors.text,
                      accent: p.colors.accent,
                      loopAppearance: p.colors,
                    },
                  }))
                  .map((l) => (
                    <button
                      className="layout-option color-option"
                      key={l.name}
                      onClick={() =>
                        change({
                          background: l.patch.background,
                          color: l.patch.color,
                          accent: l.patch.accent,
                          loopAppearance: { ...l.patch.loopAppearance },
                        })
                      }
                    >
                      <div className="color-swatches" style={{ background: l.patch.background }}>
                        <i style={{ background: l.patch.color }} />
                        <i style={{ background: l.patch.accent }} />
                      </div>
                      <b>{l.name}</b>
                      <small>{l.description}</small>
                    </button>
                  ))}
              </div>
            </>
          ) : panel === 'school' ? (
            <>
              <h3>عنصر المدرسة</h3>
              <p className="hint">
                الاسم والشعار والعبارة تُعدّل من «تعديل هوية المدرسة» في قائمة الحساب.
              </p>
              {range('حجم اسم المدرسة', 'schoolScale', 60, 180)}
              {range('عرض هوية المدرسة', 'schoolW', 20, 75)}
            </>
          ) : panel === 'text' ? (
            <>
              <h3>النص والتنسيق</h3>
              <label>
                التاريخ المعروض
                <select
                  value={t.calendar || 'gregory'}
                  onChange={(e) => change({ calendar: e.target.value })}
                >
                  <option value="gregory">ميلادي</option>
                  <option value="islamic">هجري (أم القرى)</option>
                  <option value="both">ميلادي وهجري</option>
                </select>
              </label>
              {range('حجم الخط', 'fontSize', 60, 140)}
              {range('عرض النص', 'textW', 20, 85)}
              {range('المسافة بين النصوص', 'spacing', 0.3, 3)}
              <label>
                الخط
                <select value={t.font} onChange={(e) => change({ font: e.target.value })}>
                  <option value="Cairo">كايرو</option>
                  <option value="SchoolArabic">خط المدرسة</option>
                  <option value="Noto Sans Arabic">نوتو العربي</option>
                  <option value="Arial">أريال</option>
                  <option value="Georgia">جورجيا</option>
                  <option value="Manrope">مانروب</option>
                  <option value="DM Sans">دي إم سانس</option>
                </select>
              </label>
              <label>
                المحاذاة
                <select value={t.align} onChange={(e) => change({ align: e.target.value })}>
                  <option value="right">يمين</option>
                  <option value="center">وسط</option>
                  <option value="left">يسار</option>
                </select>
              </label>
            </>
          ) : panel === 'image' ? (
            <>
              <h3>الصورة الرئيسية</h3>
              <button onClick={() => upload('image')}>
                <Upload size={17} />
                تغيير الصورة
              </button>
              <p className="hint">بعد تغيير الصورة انشر محتوى اليوم لتحديثها على الشاشة.</p>
              {range('عرض الصورة', 'imageW', 0, 80)}
              {range('ارتفاع الصورة', 'imageH', 10, 80)}
              {range('استدارة الزوايا', 'radius', 0, 80)}
              <label>
                ملاءمة الصورة
                <select value={t.fit} onChange={(e) => change({ fit: e.target.value })}>
                  <option value="cover">تغطية</option>
                  <option value="contain">احتواء</option>
                  <option value="fill">تمدد</option>
                </select>
              </label>
            </>
          ) : (
            <>
              <SlideshowEditor />
              <h3>الخلفية الثابتة والألوان</h3>
              {[
                ['background', 'لون الخلفية'],
                ['color', 'لون النص'],
                ['accent', 'اللون المميز'],
              ].map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    type="color"
                    value={t[key]}
                    onChange={(e) =>
                      change({
                        [key]: e.target.value,
                        loopAppearance: {
                          ...t.loopAppearance,
                          ...(key === 'background'
                            ? { background: e.target.value }
                            : key === 'color'
                              ? { text: e.target.value }
                              : { accent: e.target.value }),
                        },
                      })
                    }
                  />
                </label>
              ))}
              <div className="button-row">
                <button onClick={() => upload('backgroundImage')}>رفع خلفية</button>
                <button onClick={() => change({ backgroundImage: '' })}>إزالة الخلفية</button>
              </div>
            </>
          )}
          {['text', 'image', 'school'].includes(panel) && (
            <div className="position-controls">
              <h3>موضع العنصر</h3>
              <div className="nudge-pad">
                <button aria-label="تحريك لأعلى" onClick={() => nudge(0, -1)}>
                  <ArrowUp />
                </button>
                <div>
                  <button aria-label="تحريك لليمين" onClick={() => nudge(1, 0)}>
                    <ArrowRight />
                  </button>
                  <span>١٪</span>
                  <button aria-label="تحريك لليسار" onClick={() => nudge(-1, 0)}>
                    <ArrowLeft />
                  </button>
                </div>
                <button aria-label="تحريك لأسفل" onClick={() => nudge(0, 1)}>
                  <ArrowDown />
                </button>
              </div>
              {range('الموضع الأفقي', keys(element)[0]!, 0, 100 - t[keys(element)[2]!])}
              {range(
                'الموضع الرأسي',
                keys(element)[1]!,
                0,
                element === 'image' ? 94 - t.imageH : element === 'school' ? 82 : 70,
              )}
            </div>
          )}
        </Sections>
      </section>
    </div>
  );
}
