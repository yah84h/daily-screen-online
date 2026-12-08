import { ArrowLeft, Maximize2, Monitor, Music2, Palette, Presentation } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { useAdmin } from './store';
import { DailyContentFields } from './studio/DailyContentFields';
import { DailyMediaFields } from './studio/DailyMediaFields';
import { BackgroundAudioEditor } from './BackgroundAudioEditor';
import { MediaOnlyEditor } from './DisplayModes';
import { PublishBar } from './studio/PublishBar';

const modeNames = {
  daily: 'الشاشة اليومية',
  loop: 'الخلفية والساعة',
  media: 'صورة أو فيديو',
  slideshow: 'شرائح الصور',
  presentation: 'PowerPoint',
  show: 'وضع التقديم',
};

export function HomeTab() {
  const { permissions } = useAuth();
  const { data, content, template, dirty, templateDirty, busy, setModal, setTab } = useAdmin();
  const mode = template.displayMode || 'daily';
  const daily = mode === 'daily' || mode === 'loop';
  const modeStrip = (
    <div className="studio-mode-strip">
      <span>
        <Monitor size={18} aria-hidden="true" />
        <b>{modeNames[mode]}</b>
        <small>نوع العرض في المسودة</small>
      </span>
      {permissions.admin && (
        <button className="button white" onClick={() => setTab('طريقة العرض')}>
          تغيير نوع العرض
        </button>
      )}
    </div>
  );
  // Presentations have their own destination; Today points there instead of duplicating it.
  if (mode === 'show' || mode === 'presentation')
    return (
      <div className="studio-composer">
        {modeStrip}
        <section className="ds-card ds-redirect-card" aria-label="العروض">
          <span className="ds-choice-icon" aria-hidden="true">
            <Presentation size={24} />
          </span>
          <div>
            <h2>هذه الشاشة في وضع العرض التقديمي</h2>
            <p>جهّز الملفات وتحكم بالشرائح من صفحة العروض.</p>
          </div>
          <button className="button primary" onClick={() => setTab('العروض')}>
            فتح العروض
            <ArrowLeft size={17} aria-hidden="true" />
          </button>
        </section>
      </div>
    );
  return (
    <div className="studio-composer">
      {modeStrip}
      <div className="studio-compose-grid">
        <section className="studio-editor" aria-label="تحرير محتوى الشاشة">
          <div className="studio-panel-heading">
            <div>
              <h2>جهّز محتواك</h2>
              <p>المسودة لا تظهر على الشاشة حتى تنشرها.</p>
            </div>
            <div className="studio-editor-summary">
              <span className={'studio-draft-tag' + (dirty || templateDirty ? ' changed' : '')}>
                {dirty || templateDirty ? 'تعديلات غير منشورة' : 'جاهز للتعديل'}
              </span>
              <button
                type="button"
                className="icon-button studio-mobile-draft-preview"
                aria-label="معاينة المسودة"
                onClick={() => setModal('preview')}
              >
                <Maximize2 size={18} />
              </button>
            </div>
          </div>
          <fieldset disabled={!data || busy} className="studio-editor-body">
            {daily && (
              <>
                <DailyContentFields />
                <DailyMediaFields />
              </>
            )}
            {(mode === 'media' || mode === 'slideshow') && <MediaOnlyEditor />}
            <details className="studio-audio-section">
              <summary>
                <Music2 size={17} /> صوت الخلفية
              </summary>
              <section aria-label="صوت الخلفية">
                <BackgroundAudioEditor />
              </section>
            </details>
          </fieldset>
        </section>
        <section className="studio-preview" aria-label="معاينة المسودة">
          <div className="studio-panel-heading">
            <div>
              <h2>معاينة المسودة</h2>
              <p>{data?.screen.name}</p>
            </div>
            <button
              className="icon-button"
              aria-label="تكبير المعاينة"
              onClick={() => setModal('preview')}
            >
              <Maximize2 size={18} />
            </button>
          </div>
          <div className="preview-card">
            <Screen content={content} template={template} school={data?.school} />
          </div>
          <p className="studio-preview-note">معاينة صامتة للمسودة، وليست ما يعرضه التلفاز الآن.</p>
          {permissions.admin && (
            <button
              className="button white"
              onClick={() => setTab(mode === 'loop' ? 'خلفية الحصص' : 'القوالب')}
            >
              <Palette size={17} />
              تعديل التصميم
            </button>
          )}
        </section>
      </div>
      <PublishBar />
    </div>
  );
}
