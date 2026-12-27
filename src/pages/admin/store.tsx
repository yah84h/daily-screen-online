import { syncedTheme } from '@/lib/loopAppearance';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as api from '@/lib/api';
import { uploadImage, uploadMedia } from '@/lib/media';
import { recognitionOf } from '@/lib/loop';
import { withDisplayMode } from '@/lib/slideshow';
import { defaultTemplate, initialContent, type Content, type Template } from '@/lib/types';

export type Tab =
  | 'المساعد'
  | 'الشاشات'
  | 'الرئيسية'
  | 'العروض'
  | 'التحكم'
  | 'الجدولة'
  | 'طريقة العرض'
  | 'القوالب'
  | 'السجل'
  | 'خلفية الحصص'
  | 'المناسبات'
  | 'تصميم الاختبارات'
  | 'المزيد';
export type Modal =
  | ''
  | 'preview'
  | 'published-preview'
  | 'pair'
  | 'schedule'
  | 'optional'
  | 'settings'
  | 'setup'
  | 'school-identity';
export type UploadTarget =
  | 'image'
  | 'secondary'
  | 'qr'
  | 'logo'
  | 'fullMedia'
  | 'schoolLogoTemplate'
  | 'backgroundImage'
  | 'schoolLogo'
  | 'examLogo'
  | 'examBackground'
  | `studentPhoto:${string}`;

type Store = {
  data: api.AdminData | null;
  loadError: string;
  reload: () => Promise<void>;
  /** `sure`: the caller already asked about unsaved edits. */
  selectScreen: (id: string, sure?: boolean) => void;
  tab: Tab;
  setTab: (t: Tab) => void;
  modal: Modal;
  setModal: (m: Modal) => void;
  content: Content;
  selectContentDate: (date: string, autoDate?: boolean) => Promise<void>;
  dateLoading: boolean;
  dateNotice: string;
  edit: (key: keyof Content, value: Content[keyof Content]) => void;
  setContent: (c: Content, dirty?: boolean) => void;
  template: Template;
  setTemplate: (t: Template | ((t: Template) => Template)) => void;
  dirty: boolean;
  templateDirty: boolean;
  saveDesign: () => Promise<boolean>;
  applyDisplayMode: (mode: NonNullable<Template['displayMode']>) => Promise<boolean>;
  /** Resolves true once the screen has the new content. */
  publishScreen: () => Promise<boolean>;
  busy: boolean;
  toast: string;
  notify: (m: string) => void;
  run: <T>(fn: () => Promise<T>, success?: string) => Promise<T | undefined>;
  chooseImage: (target: UploadTarget) => void;
  fileInput: ReactNode;
};

const Ctx = createContext<Store | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<api.AdminData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<Tab>('الرئيسية');
  const [modal, setModal] = useState<Modal>('');
  const [content, setContentState] = useState<Content>(initialContent);
  const [template, setTemplateState] = useState<Template>(defaultTemplate);
  const [templateDirty, setTemplateDirty] = useState(false);
  const templateDirtyRef = useRef(false);
  const templateRevision = useRef(0);
  const contentRevision = useRef(0);
  const setTemplate: Store['setTemplate'] = (value) => {
    setTemplateState((prev) => syncedTheme(typeof value === 'function' ? value(prev) : value));
    templateRevision.current++;
    templateDirtyRef.current = true;
    setTemplateDirty(true);
  };
  const [dateLoading, setDateLoading] = useState(false);
  const [dateNotice, setDateNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const contentDirtyRef = useRef(false);
  const currentContent = useRef(content);
  currentContent.current = content;
  const seenPublished = useRef('');
  useEffect(() => {
    contentDirtyRef.current = dirty;
  }, [dirty]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const target = useRef<UploadTarget>('image');
  const loadedFor = useRef<string | null>(null);
  const screenId = useRef<string | null>(localStorage.getItem('admin-screen'));

  const notify = useCallback((m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 4000);
  }, []);

  const reload = useCallback(async () => {
    try {
      const requested = screenId.current;
      const requestedRevision = contentRevision.current;
      const d = await api.loadAdmin(requested);
      if (requested !== screenId.current) return;
      setData((previous) => (JSON.stringify(previous) === JSON.stringify(d) ? previous : d));
      setLoadError('');
      const publishedKey = JSON.stringify([d.screen.id, d.current?.id, d.current?.content]);
      const changedPublished = !!seenPublished.current && seenPublished.current !== publishedKey;
      seenPublished.current = publishedKey;
      if (loadedFor.current !== d.screen.id) {
        loadedFor.current = d.screen.id;
        screenId.current = d.screen.id;
        localStorage.setItem('admin-screen', d.screen.id);
        setTemplateState(syncedTheme({ ...defaultTemplate, ...d.screen.template }));
        templateDirtyRef.current = false;
        setTemplateDirty(false);
        setContentState({
          ...initialContent,
          ...(d.screen.draft || d.current?.content || {}),
        });
        setDirty(!!d.screen.draft);
        setDateNotice('');
      } else {
        // A new day's scheduled post must reach an untouched editor as well as
        // the TV. Protect unsaved edits and manually selected date previews.
        if (
          changedPublished &&
          !contentDirtyRef.current &&
          requestedRevision === contentRevision.current &&
          currentContent.current.autoDate &&
          d.current
        ) {
          contentRevision.current++;
          setContentState({ ...initialContent, ...d.current.content });
        }
        if (!templateDirtyRef.current) {
          const next = syncedTheme({ ...defaultTemplate, ...d.screen.template });
          setTemplateState((previous) =>
            JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
          );
        }
      }
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    reload();
    const t = setInterval(reload, 20_000); // لتحديث حالة التلفزيون «متصلة/غير متصلة»
    return () => clearInterval(t);
  }, [reload]);

  const selectScreen: Store['selectScreen'] = (id, sure = false) => {
    if (busy) {
      notify('انتظر اكتمال الحفظ أو رفع الصورة.');
      return;
    }
    if (
      !sure &&
      (dirty || templateDirty) &&
      !confirm('لديك تعديلات غير محفوظة. الانتقال إلى شاشة أخرى سيتجاهلها. متابعة؟')
    )
      return;
    screenId.current = id;
    reload();
  };

  const edit: Store['edit'] = (key, value) => {
    contentRevision.current++;
    setContentState((c) => ({ ...c, [key]: value }));
    contentDirtyRef.current = true;
    setDirty(true);
  };
  const setContent: Store['setContent'] = (c, d = true) => {
    contentRevision.current++;
    setContentState(c);
    contentDirtyRef.current = d;
    setDirty(d);
  };

  const selectContentDate: Store['selectContentDate'] = async (date, autoDate = false) => {
    if (!data || busy || dateLoading || !date) return;
    const selected = data.screen.id,
      revision = contentRevision.current;
    setDateLoading(true);
    setDateNotice('');
    try {
      const post = await api.contentForDate(selected, date);
      if (screenId.current !== selected) return;
      if (contentRevision.current !== revision) {
        setDateNotice(
          'عدّلت المسودة أثناء تحميل اليوم؛ بقيت تعديلاتك كما هي. اختر التاريخ مجددًا لتحميل محتواه.',
        );
        return;
      }
      if (post) {
        setContent({
          ...initialContent,
          ...post.content,
          title: post.content.title ?? '',
          subtitle: post.content.subtitle ?? '',
          body: post.content.body ?? '',
          badge: post.content.badge ?? '',
          footer: post.content.footer ?? '',
          date,
          autoDate,
        });
        setDateNotice('تم تحميل محتوى ' + date + ' في المحرر والمعاينة. لم يُنشر شيء على الشاشة.');
      } else {
        setContent({ ...content, date, autoDate });
        setDateNotice(
          'لا يوجد محتوى محفوظ أو مجدول لهذا التاريخ. تغيّر التاريخ فقط وبقيت المسودة الحالية.',
        );
      }
    } catch (error) {
      setDateNotice((error as Error).message);
    } finally {
      setDateLoading(false);
    }
  };

  const run: Store['run'] = async (fn, success) => {
    setBusy(true);
    try {
      const r = await fn();
      if (success) notify(success);
      await reload();
      return r;
    } catch (e) {
      notify((e as Error).message || 'حدث خطأ.');
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  const publishScreen = async () => {
    if (!data || busy) return false;
    const designRevision = templateRevision.current;
    const textRevision = contentRevision.current;
    const result = await run(async () => {
      await api.publish(data.screen.id, content, template);
      if (designRevision === templateRevision.current) {
        templateDirtyRef.current = false;
        setTemplateDirty(false);
      }
      if (textRevision === contentRevision.current) setDirty(false);
      return true;
    }, 'تم نشر المحتوى ووضع العرض والإعدادات على الشاشة.');
    return result === true;
  };
  const saveDesign = async () => {
    if (!data) return false;
    const revision = templateRevision.current;
    const result = await run(async () => {
      await api.saveTemplate(data.screen.id, template);
      if (templateRevision.current === revision) {
        templateDirtyRef.current = false;
        setTemplateDirty(false);
      }
      return true;
    }, 'تم حفظ القالب وإعدادات الخلفية.');
    return result === true;
  };

  /** Saves only the display mode (on top of the screen's saved template) and leaves
   * unsaved design edits and draft content untouched. */
  const applyDisplayMode: Store['applyDisplayMode'] = async (mode) => {
    if (!data || busy) return false;
    const selected = data.screen.id;
    const saved = withDisplayMode(
      syncedTheme({ ...defaultTemplate, ...data.screen.template }),
      mode,
    );
    const result = await run(async () => {
      await api.saveTemplate(selected, saved);
      if (screenId.current !== selected) return true;
      if (!templateDirtyRef.current) setTemplateState(saved);
      else
        setTemplateState((prev) => ({
          ...prev,
          displayMode: saved.displayMode,
          mediaSlideshow: saved.mediaSlideshow,
          slideshow: saved.slideshow,
          showKey: saved.showKey,
          rotation: saved.rotation,
        }));
      return true;
    }, 'تم تطبيق وضع العرض على الشاشة.');
    return result === true;
  };

  const chooseImage = (t: UploadTarget) => {
    if (busy) return;
    target.current = t;
    if (fileRef.current)
      fileRef.current.accept =
        t === 'fullMedia' || t === 'image'
          ? 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/x-m4v,video/webm,.mp4,.m4v,.webm,.gif'
          : 'image/*,.jpg,.jpeg,.png,.webp';
    fileRef.current?.click();
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const t = target.current;
      const url = await (t === 'fullMedia' || t === 'image' ? uploadMedia : uploadImage)(
        file,
        t === 'backgroundImage' || t === 'examBackground'
          ? 'backgrounds'
          : ['schoolLogo', 'logo', 'examLogo'].includes(t)
            ? 'logos'
            : 'content',
      );
      if (t === 'fullMedia') {
        const video = /^video\//.test(file.type) || /\.(mp4|m4v|webm)$/i.test(file.name);
        setContentState((c) => ({ ...c, fullMedia: url, fullType: video ? 'video' : 'image' }));
        contentDirtyRef.current = true;
        setDirty(true);
      } else if (t === 'image') {
        const video = /^video\//.test(file.type) || /\.(mp4|webm)$/i.test(file.name);
        setContentState((c) => ({ ...c, image: url, imageType: video ? 'video' : 'image' }));
        contentDirtyRef.current = true;
        setDirty(true);
      } else if (t === 'schoolLogoTemplate') setTemplate((tp) => ({ ...tp, schoolLogo: url }));
      else if (t === 'backgroundImage') setTemplate((tp) => ({ ...tp, backgroundImage: url }));
      else if (t === 'examBackground')
        setTemplate((tp) => ({
          ...tp,
          examLook: { ...tp.examLook, image: url, backdrop: 'image' },
        }));
      else if (t === 'examLogo') {
        setContentState((c) => (c.exam ? { ...c, exam: { ...c.exam, logo: url } } : c));
        contentDirtyRef.current = true;
        setDirty(true);
      } else if (t === 'schoolLogo') {
        await api.saveSchool({ logo_url: url });
        await reload();
      } else if (t.startsWith('studentPhoto:')) {
        const id = t.slice('studentPhoto:'.length);
        setTemplate((tp) => ({
          ...tp,
          recognition: {
            ...recognitionOf(tp),
            students: recognitionOf(tp).students.map((student) =>
              student.id === id ? { ...student, photo: url } : student,
            ),
          },
        }));
      } else edit(t as keyof Content, url);
      notify(
        t.startsWith('studentPhoto:')
          ? 'صورة الطالب جاهزة. احفظ إعدادات الخلفية لتطبيقها.'
          : t === 'schoolLogo'
            ? 'تم حفظ الشعار.'
            : t === 'examBackground'
              ? 'الصورة جاهزة. احفظ تصميم الاختبارات لتظهر على التلفاز.'
              : 'الصورة جاهزة. اضغط «نشر على الشاشة» لعرضها على التلفزيون.',
      );
    } catch (e) {
      notify((e as Error).message || 'تعذّر الرفع.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
      setBusy(false);
    }
  };

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept="image/*,.jpg,.jpeg,.png,.webp"
      hidden
      onChange={(e) => onFile(e.target.files?.[0])}
    />
  );

  return (
    <Ctx.Provider
      value={{
        data,
        loadError,
        reload,
        selectScreen,
        tab,
        setTab,
        modal,
        setModal,
        content,
        selectContentDate,
        dateLoading,
        dateNotice,
        edit,
        setContent,
        template,
        setTemplate,
        dirty,
        templateDirty,
        saveDesign,
        applyDisplayMode,
        publishScreen,
        busy,
        toast,
        notify,
        run,
        chooseImage,
        fileInput,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAdmin() {
  const s = useContext(Ctx);
  if (!s) throw Error('useAdmin outside provider');
  return s;
}

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('ar-SA-u-ca-gregory', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Riyadh',
  });
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('ar-SA-u-ca-gregory', {
    timeZone: 'Asia/Riyadh',
  });
export const fmtDate = (ymd: string) =>
  new Date(ymd + 'T00:00:00+03:00').toLocaleDateString('ar-SA-u-ca-gregory', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Riyadh',
  });
