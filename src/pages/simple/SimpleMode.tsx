import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Image as ImageIcon,
  ImagePlus,
  LayoutGrid,
  LogOut,
  Music2,
  Pencil,
  PanelsTopLeft,
  Presentation,
  Send,
  Trash2,
  Type,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { DailyMedia } from '@/components/DailyMedia';
import { Screen } from '@/components/Screen';
import { ThemeToggle } from '@/components/ThemeToggle';
import * as api from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { AUDIO_ACCEPT, audioFromLink, uploadAudio, uploadMedia } from '@/lib/media';
import { rememberSimple } from '@/lib/simpleMode';
import { withDisplayMode } from '@/lib/slideshow';
import { LeavePresentationConfirm, isPresentationMode, modeName } from '../admin/DisplayModes';
import { Modals } from '../admin/Modals';
import { ShowEditor } from '../admin/ShowEditor';
import { useExamDraft } from '../admin/examDraft';
import { onlineCount } from '../admin/shell/TargetBar';
import { useAdmin } from '../admin/store';
import { useReadyToPublish } from '../admin/studio/PublishBar';
import { ExamNames, examDayHint } from './ExamNames';
import { LoopMix, withLoopMix } from './LoopMix';
import './simple.css';

const ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/x-m4v,video/webm,.mp4,.m4v,.webm,.gif';

/** The only views offered here. Everything else belongs to the full control space. */
const views = [
  ['daily', 'صورة ونص', PanelsTopLeft],
  ['media', 'صورة فقط', ImageIcon],
  ['loop', 'الساعة والحصص', Clock],
  ['show', 'عرض تقديمي', Presentation],
  ['exam', 'الاختبارات', ClipboardList],
] as const;
type View = (typeof views)[number][0];
const isView = (mode: string): mode is View => views.some(([id]) => id === mode);

/**
 * «الوضع البسيط»: one page for everyday use. Change the photo, the name or the view, see it in
 * the preview, press publish. It edits the same draft as the full control space (one shared
 * store), so moving between the two keeps unsaved work. Nothing reaches the TV before «نشر».
 */
export default function SimpleMode() {
  const {
    data,
    loadError,
    reload,
    selectScreen,
    setModal,
    content,
    edit,
    template,
    setTemplate,
    dirty,
    templateDirty,
    busy,
    toast,
    run,
    publishScreen,
    fileInput,
  } = useAdmin();
  const { permissions, staff, signOut } = useAuth();
  const navigate = useNavigate();
  const ready = useReadyToPublish();
  const picker = useRef<HTMLInputElement>(null);
  const soundPicker = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<'' | 'photo' | 'sound' | 'link'>('');
  const [soundLink, setSoundLink] = useState('');
  const [confirming, setConfirming] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const staffId = staff?.id;

  useEffect(() => rememberSimple(staffId, true), [staffId]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const cancelConfirm = useCallback(() => setConfirming(''), []);

  const mode = template.displayMode || 'daily';
  const applied = data?.screen.template.displayMode || 'daily';
  const presenting = mode === 'show';
  const editable = isView(mode) && !presenting;
  const exam = mode === 'exam';
  useExamDraft(exam);
  const otherDay = exam ? examDayHint(content, data?.current?.content) : '';
  const changed = dirty || templateDirty;
  const connected = onlineCount(data?.devices) > 0;
  const paired = !!data?.devices.length;

  const playlist = content.videoPlaylist?.enabled ? content.videoPlaylist.items : [];
  const full = mode === 'media';
  const first = playlist.length ? playlist[0] : null;
  const photo = full ? first?.url || content.fullMedia || '' : content.image;
  const photoType = full ? first?.type || content.fullType : content.imageType;

  const openFullMode = () => {
    rememberSimple(staffId, false);
    navigate('/admin');
  };

  /** One photo for every view, so changing the view never brings back an older photo. */
  const upload = async (file: File) => {
    setUploading('photo');
    await run(async () => {
      const url = await uploadMedia(file);
      const type =
        file.type.startsWith('video/') || /\.(mp4|m4v|webm)$/i.test(file.name) ? 'video' : 'image';
      edit('image', url);
      edit('imageType', type);
      edit('imageCrop', undefined);
      edit('fullMedia', url);
      edit('fullType', type);
      edit('fullCrop', undefined);
      if (content.videoPlaylist?.enabled)
        edit('videoPlaylist', { ...content.videoPlaylist, enabled: false });
      // Center photos chosen in the full mode would hide the new photo.
      if (permissions.admin && template.centerSlideshow?.enabled)
        setTemplate((t) => ({
          ...t,
          centerSlideshow: t.centerSlideshow && { ...t.centerSlideshow, enabled: false },
        }));
    }, 'الصورة جاهزة. اضغط «نشر على الشاشة» لتظهر.');
    setUploading('');
  };

  const sound = content.backgroundAudio;
  const uploadSound = async (file: File) => {
    setUploading('sound');
    await run(async () => {
      const url = await uploadAudio(file);
      edit('backgroundAudio', { ...sound, url, name: file.name });
    }, 'الصوت جاهز. اضغط «نشر على الشاشة» ليعمل.');
    setUploading('');
  };

  const applySoundLink = async () => {
    setUploading('link');
    const found = await run(
      () => audioFromLink(soundLink),
      'الصوت جاهز. اضغط «نشر على الشاشة» ليعمل.',
    );
    if (found) {
      edit('backgroundAudio', { ...sound, ...found });
      setSoundLink('');
    }
    setUploading('');
  };

  const chooseView = (view: View) => {
    if (view === mode) return;
    if (view === 'media' && !content.fullMedia && !playlist.length && content.image) {
      edit('fullMedia', content.image);
      edit('fullType', content.imageType || 'image');
      edit('fullCrop', content.imageCrop);
    }
    setTemplate((t) => {
      const next = withDisplayMode(t, view);
      // Positions placed by hand in the full mode stay until a mix is chosen here.
      return view === 'loop' && !next.loopPositions ? withLoopMix(next) : next;
    });
  };

  const publish = () => {
    // Publishing over a live presentation stops it: always ask, for this exact screen.
    if (data && isPresentationMode(applied) && mode !== applied) setConfirming(data.screen.id);
    else void publishScreen();
  };
  const publishConfirmed = () => {
    const screenId = confirming;
    setConfirming('');
    if (data?.screen.id === screenId) void publishScreen();
  };

  const saveName = async () => {
    if (!renaming?.name.trim()) return;
    const saved = await run(async () => {
      await api.renameScreen(renaming.id, renaming.name);
      return true;
    }, 'تم تغيير اسم الشاشة.');
    if (saved) setRenaming(null);
  };

  const status = !data?.current
    ? ['', 'لم يُنشر شيء بعد']
    : changed
      ? ['pending', 'تغييرات لم تُنشر']
      : ['done', 'منشور'];
  const textHint =
    mode === 'media'
      ? 'لا يظهر النص مع «صورة فقط».'
      : mode === 'loop' && !template.loopExtras?.topic
        ? 'لا يظهر النص مع «الساعة والحصص» على هذه الشاشة.'
        : '';

  return (
    <div className="ds-root ds-app sm-app" dir="rtl">
      {fileInput}
      <input
        ref={picker}
        hidden
        type="file"
        aria-label="ملف الصورة"
        accept={ACCEPT}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void upload(file);
        }}
      />
      <input
        ref={soundPicker}
        hidden
        type="file"
        aria-label="ملف الصوت"
        accept={AUDIO_ACCEPT}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void uploadSound(file);
        }}
      />
      <main className="sm-main">
        <header className="sm-head">
          <div className="sm-head-name">
            <small>{data?.school.name || 'شاشة المدرسة'}</small>
            {renaming ? (
              <form
                className="sm-rename"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveName();
                }}
              >
                <input
                  autoFocus
                  aria-label="اسم الشاشة"
                  maxLength={80}
                  value={renaming.name}
                  onChange={(event) => setRenaming({ ...renaming, name: event.target.value })}
                  onKeyDown={(event) => event.key === 'Escape' && setRenaming(null)}
                />
                <button
                  type="submit"
                  className="sm-round dark"
                  aria-label="حفظ اسم الشاشة"
                  disabled={busy || !renaming.name.trim()}
                >
                  <Check size={20} />
                </button>
              </form>
            ) : (
              <div className="sm-title">
                <h1>{data?.screen.name || 'شاشتك'}</h1>
                {data && data.screens.length > 1 && (
                  <label className="sm-switch">
                    <ChevronDown size={20} aria-hidden="true" />
                    <select
                      aria-label="اختيار الشاشة"
                      value={data.screen.id}
                      disabled={busy}
                      onChange={(event) => selectScreen(event.target.value)}
                    >
                      {data.screens.map((screen) => (
                        <option key={screen.id} value={screen.id}>
                          {screen.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {data && permissions.admin && (
                  <button
                    type="button"
                    className="sm-round"
                    aria-label="تغيير اسم الشاشة"
                    onClick={() => setRenaming({ id: data.screen.id, name: data.screen.name })}
                  >
                    <Pencil size={17} />
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="sm-head-side">
            {data &&
              (!paired && permissions.admin ? (
                <button type="button" className="sm-pill action" onClick={() => setModal('pair')}>
                  ربط تلفزيون
                </button>
              ) : (
                <span className={'sm-pill' + (connected ? ' done' : '')}>
                  <i aria-hidden="true" />
                  {connected ? 'متصلة' : paired ? 'غير متصلة' : 'غير مربوطة'}
                </span>
              ))}
            <ThemeToggle />
          </div>
        </header>

        {!online && (
          <p className="sm-alert">
            <WifiOff size={18} aria-hidden="true" />
            لا يوجد اتصال بالإنترنت. لن يصل التغيير إلى الشاشة الآن.
          </p>
        )}
        {loadError && (
          <div className="sm-alert" role="alert">
            <span>{loadError}</span>
            <button type="button" className="sm-pill action" onClick={() => void reload()}>
              إعادة المحاولة
            </button>
          </div>
        )}

        {!data ? (
          !loadError && (
            <p className="sm-card sm-loading" role="status">
              جارٍ التحميل…
            </p>
          )
        ) : (
          <div className="sm-grid">
            <section className="sm-card sm-hero" aria-labelledby="sm-preview">
              <div className="sm-card-head">
                <h2 id="sm-preview">معاينة</h2>
                <span className={'sm-pill ' + status[0]} role="status">
                  {status[0] === 'done' && <Check size={15} aria-hidden="true" />}
                  {status[1]}
                </span>
              </div>
              {isPresentationMode(mode) ? (
                <div className="sm-busy-screen">
                  <Presentation size={30} aria-hidden="true" />
                  <b>
                    {isPresentationMode(applied)
                      ? 'الشاشة تعرض عرضًا تقديميًا الآن'
                      : 'عرض تقديمي: PowerPoint وفيديو وصور'}
                  </b>
                </div>
              ) : (
                <div className="sm-preview">
                  <Screen content={content} template={template} school={data.school} />
                </div>
              )}
              {!isView(mode) && (
                <p className="sm-hint">
                  الشاشة على «{modeName(mode)}».{' '}
                  {permissions.admin
                    ? 'اختر شكلًا آخر لتغيير الصورة والنص، أو افتح الوضع الكامل لإدارته.'
                    : 'يغيّره مسؤول الحساب.'}
                </p>
              )}
              {editable && (
                <div className="sm-dock">
                  <button
                    type="button"
                    className="sm-publish"
                    disabled={busy || !ready || !!otherDay}
                    onClick={publish}
                  >
                    <Send size={19} aria-hidden="true" />
                    {uploading === 'photo'
                      ? 'جارٍ رفع الصورة…'
                      : uploading === 'sound'
                        ? 'جارٍ رفع الصوت…'
                        : busy
                          ? 'لحظة…'
                          : 'نشر على الشاشة'}
                  </button>
                  {(!ready || otherDay) && (
                    <p className="sm-hint">
                      {otherDay ||
                        (exam
                          ? 'اكتب مادة لجنة واحدة على الأقل.'
                          : full
                            ? 'اختر صورة أولًا.'
                            : 'اكتب الاسم أولًا لتتمكن من النشر.')}
                    </p>
                  )}
                </div>
              )}
            </section>

            <div className="sm-stack">
              {presenting && (
                <section className="sm-card sm-show cs-app" aria-label="العرض التقديمي">
                  <ShowEditor simple />
                </section>
              )}
              {exam && <ExamNames admin={permissions.admin} onFullMode={openFullMode} />}
              {editable && !exam && (
                <>
                  <section className="sm-card" aria-labelledby="sm-photo">
                    <div className="sm-card-head">
                      <h2 id="sm-photo">
                        <ImageIcon size={19} aria-hidden="true" />
                        الصورة
                      </h2>
                    </div>
                    <button
                      type="button"
                      className="sm-photo"
                      disabled={busy}
                      onClick={() => picker.current?.click()}
                    >
                      <span className="sm-photo-thumb" aria-hidden="true">
                        {photo && photoType !== 'audio' ? (
                          <DailyMedia src={photo} type={photoType} large={false} />
                        ) : (
                          <ImagePlus size={26} />
                        )}
                      </span>
                      <span>
                        <b>
                          {uploading === 'photo'
                            ? 'جارٍ الرفع…'
                            : photo
                              ? 'تغيير الصورة'
                              : 'اختيار صورة'}
                        </b>
                        <small>صورة أو فيديو من جهازك</small>
                      </span>
                    </button>
                  </section>

                  <section className="sm-card" aria-labelledby="sm-text">
                    <div className="sm-card-head">
                      <h2 id="sm-text">
                        <Type size={19} aria-hidden="true" />
                        الاسم والرسالة
                      </h2>
                    </div>
                    <label className="sm-field">
                      الاسم
                      <input
                        maxLength={100}
                        value={content.title}
                        disabled={busy}
                        placeholder="مثال: يوم المعلم"
                        onChange={(event) => edit('title', event.target.value)}
                      />
                    </label>
                    {content.showSubtitle && (
                      <label className="sm-field">
                        سطر تحت الاسم
                        <input
                          maxLength={160}
                          value={content.subtitle}
                          disabled={busy}
                          placeholder="اختياري"
                          onChange={(event) => edit('subtitle', event.target.value)}
                        />
                      </label>
                    )}
                    <label className="sm-field">
                      الرسالة
                      <textarea
                        rows={3}
                        maxLength={700}
                        value={content.body}
                        disabled={busy}
                        placeholder="جملة قصيرة تُقرأ من بعيد"
                        onChange={(event) => edit('body', event.target.value)}
                      />
                    </label>
                    {textHint && <p className="sm-hint">{textHint}</p>}
                  </section>

                  <section className="sm-card" aria-labelledby="sm-sound">
                    <div className="sm-card-head">
                      <h2 id="sm-sound">
                        <Music2 size={19} aria-hidden="true" />
                        صوت الخلفية
                      </h2>
                      {sound && (
                        <button
                          type="button"
                          className="sm-round"
                          aria-label="إزالة الصوت"
                          disabled={busy}
                          onClick={() => edit('backgroundAudio', undefined)}
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      className="sm-photo"
                      disabled={busy}
                      onClick={() => soundPicker.current?.click()}
                    >
                      <span className="sm-photo-thumb sound" aria-hidden="true">
                        <Music2 size={24} />
                      </span>
                      <span>
                        <b>
                          {uploading === 'sound'
                            ? 'جارٍ الرفع…'
                            : sound
                              ? 'تغيير الصوت'
                              : 'اختيار ملف صوت'}
                        </b>
                        <small>{sound ? <bdi>{sound.name}</bdi> : 'MP3 من جهازك'}</small>
                      </span>
                    </button>
                    <form
                      className="sm-link"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void applySoundLink();
                      }}
                    >
                      <input
                        type="url"
                        dir="ltr"
                        aria-label="رابط الصوت من Google Drive"
                        placeholder="أو الصق رابط Google Drive"
                        value={soundLink}
                        disabled={busy}
                        onChange={(event) => setSoundLink(event.target.value)}
                      />
                      {soundLink.trim() && (
                        <button type="submit" className="sm-pill action" disabled={busy}>
                          {uploading === 'link' ? 'لحظة…' : 'استخدام'}
                        </button>
                      )}
                    </form>
                    {sound && (
                      <label className="sm-volume">
                        <Volume2 size={20} aria-hidden="true" />
                        <input
                          type="range"
                          aria-label="مستوى الصوت"
                          min={0}
                          max={100}
                          step={5}
                          disabled={busy}
                          value={Math.round((sound.volume ?? 0.5) * 100)}
                          onChange={(event) =>
                            edit('backgroundAudio', {
                              ...sound,
                              volume: Number(event.target.value) / 100,
                            })
                          }
                        />
                      </label>
                    )}
                  </section>
                </>
              )}

              {permissions.admin && (
                <section className="sm-card" aria-labelledby="sm-view">
                  <div className="sm-card-head">
                    <h2 id="sm-view">
                      <LayoutGrid size={19} aria-hidden="true" />
                      شكل الشاشة
                    </h2>
                  </div>
                  <div className="sm-views" role="group" aria-labelledby="sm-view">
                    {views.map(([id, name, Icon]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={mode === id}
                        disabled={busy}
                        onClick={() => chooseView(id)}
                      >
                        <Icon size={26} aria-hidden="true" />
                        {name}
                      </button>
                    ))}
                  </div>
                  {mode === 'loop' && <LoopMix />}
                </section>
              )}
            </div>
          </div>
        )}

        <footer className="sm-foot">
          <button type="button" onClick={openFullMode}>
            <LayoutGrid size={17} aria-hidden="true" />
            الوضع الكامل
          </button>
          <button type="button" onClick={() => void signOut()}>
            <LogOut size={17} aria-hidden="true" />
            تسجيل الخروج
          </button>
        </footer>
      </main>
      {toast && (
        <div className="studio-toast" role="status">
          <Check size={18} aria-hidden="true" />
          {toast}
        </div>
      )}
      {confirming && (
        <LeavePresentationConfirm
          target={modeName(mode)}
          legacy={applied === 'presentation'}
          onCancel={cancelConfirm}
          onProceed={publishConfirmed}
        />
      )}
      <Modals />
    </div>
  );
}
