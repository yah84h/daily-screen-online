import { mediaSlideshowOf, withDisplayMode } from '@/lib/slideshow';
import { useAdmin } from '../store';

/**
 * «الصورة الرئيسية» for this screen, without any new storage: the daily draft image, the single
 * full-screen media (first item), or, for a slideshow, the first photo in its order. Choosing a
 * slideshow photo only reorders the draft; nothing is saved or published here.
 */
export function MainPhotoPicker() {
  const { template, setTemplate, busy } = useAdmin();
  const mode = template.displayMode || 'daily';
  const draftTag = <span className="ds-draft-tag">مسودة</span>;
  if (mode !== 'slideshow')
    return (
      <p className="ds-widget-hint ds-main-photo-hint">
        {draftTag}
        {mode === 'media'
          ? ' الصورة الرئيسية هي أول ملف في القائمة أدناه. تظهر على الشاشة بعد النشر.'
          : ' الصورة الرئيسية هي صورة الشاشة أدناه. تظهر على الشاشة بعد النشر.'}
      </p>
    );
  const images = mediaSlideshowOf(template).images;
  if (!images.length)
    return (
      <p className="ds-widget-hint ds-main-photo-hint">
        {draftTag} أضف صورًا للعرض، ثم اختر الصورة الأولى من هنا.
      </p>
    );
  const makeFirst = (id: string) =>
    setTemplate((t) => {
      const show = mediaSlideshowOf(t);
      const picked = show.images.find((image) => image.id === id);
      if (!picked || show.images[0]?.id === id) return t;
      return {
        ...withDisplayMode(t, 'slideshow'),
        mediaSlideshow: {
          ...show,
          images: [picked, ...show.images.filter((image) => image.id !== id)],
        },
      };
    });
  return (
    <div className="ds-main-photo">
      <p className="ds-widget-hint ds-main-photo-hint">
        {draftTag} الصورة الرئيسية هي أول صورة في العرض. اختر صورة لتصبح الأولى، ثم انشر.
      </p>
      <div className="ds-main-photo-list" role="radiogroup" aria-label="الصورة الرئيسية للعرض">
        {images.map((image, index) => (
          <button
            key={image.id}
            type="button"
            role="radio"
            aria-checked={index === 0}
            aria-label={(image.name || 'صورة ' + (index + 1)) + (index === 0 ? ' · الأولى' : '')}
            disabled={busy}
            onClick={() => makeFirst(image.id)}
          >
            <img src={image.url} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}
