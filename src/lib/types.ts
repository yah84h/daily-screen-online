export type Content = {
  /** Exam mode: the day's committees, times and attendance. */
  exam?: import('./exam').ExamBoard;
  videoPlaylist?: {
    enabled: boolean;
    loop: boolean;
    items: {
      id: string;
      url: string;
      name: string;
      type: 'video' | 'image';
      seconds?: number;
      crop?: import('./mediaCrop').MediaCrop;
    }[];
  };
  imageType?: 'image' | 'video';
  imageCrop?: import('./mediaCrop').MediaCrop;
  fullCrop?: import('./mediaCrop').MediaCrop;
  backgroundAudio?: {
    url: string;
    name: string;
    /** Starts by itself on the TV (default on). */
    autoplay?: boolean;
    /** Repeats forever (default on). */
    loop?: boolean;
    /** 0–1 (default 0.5). */
    volume?: number;
  };
  presentation?: import('./presentation').Presentation;
  videoPreparation?: 'stream' | 'buffer' | 'cache';
  videoSound?: boolean;
  videoLoop?: boolean;
  videoControls?: boolean;
  fullMedia?: string;
  fullType?: 'image' | 'video' | 'audio';
  mediaFit?: 'cover' | 'contain' | 'fill';
  title: string;
  subtitle: string;
  body: string;
  badge: string;
  footer: string;
  image: string;
  secondary: string;
  qr: string;
  logo: string;
  autoDate: boolean;
  date: string;
  showSubtitle: boolean;
  showFooter: boolean;
  showBadge: boolean;
  showSecondary: boolean;
  showQR: boolean;
};

export type RecognitionStudent = { id: string; name: string; achievement: string; photo?: string };
export type RecognitionBoard = {
  source?: 'manual' | 'qudrat-pro';
  qudratPro?: import('../../local-test/qudrat-data.mjs').QudratOptions;
  enabled: boolean;
  title: string;
  subtitle: string;
  pageSeconds: number;
  width?: number;
  height?: number;
  style?: 'classic' | 'solo' | 'group';
  groupSize?: 2 | 3 | 4;
  students: RecognitionStudent[];
};
export type Timetable = { periods: [string, string][] };

export type SavedLayout = {
  id: string;
  name: string;
  mode: 'daily' | 'loop';
  patch: Partial<Template>;
};

export type Template = {
  customDays?: import('./customDays').CustomDay[];
  savedLayouts?: SavedLayout[];
  rotation?: import('../../local-test/rotation.mjs').DisplayRotation;
  displayMode?: 'daily' | 'loop' | 'media' | 'slideshow' | 'presentation' | 'show' | 'exam';
  /** Presenting mode: shared secret the phone uses to command this screen's TV. */
  showKey?: string;
  /** Play the school intro/loop/outro when switching between the big modes (default on). */
  modeTransitions?: boolean;
  /** Exam mode: colours, transparency, background and timer of the board. */
  examLook?: Partial<import('./examLook').ExamLook>;
  schoolName?: string;
  schoolTagline?: string;
  schoolLogo?: string;
  schoolX?: number;
  schoolY?: number;
  schoolW?: number;
  schoolScale?: number;
  dismissalLabel?: string;
  dismissalDetail?: string;
  loopHidePhoto?: boolean;
  loopPositions?: Partial<
    Record<import('./loopPositions').LoopElement, import('./loopPositions').LoopPosition>
  >;
  loopLayout?: string;
  loopBackdrop?:
    'waves' | 'zigzag' | 'school-video' | 'html' | 'aurora' | 'dots' | 'grid' | 'orbits' | 'plain';
  loopCardStyle?: 'soft' | 'glass' | 'outlined';
  /** Classes background: elements switched off (see LOOP_ELEMENTS). */
  loopHidden?: string[];
  /** Classes background: free text blocks (position / width in %, size in % of screen width). */
  loopTexts?: LoopText[];
  /** Classes background: custom HTML designs (position / size in % of the screen). */
  loopHtml?: LoopHtml[];
  /** Classes background: an uploaded HTML page used as the whole wallpaper (backdrop 'html'). */
  loopWallpaperHtml?: { name: string; html: string };
  loopExtras?: {
    topic?: boolean;
    announcement?: boolean;
    announcementTitle?: string;
    announcementText?: string;
    qr?: boolean;
    qrLabel?: string;
    schedule?: boolean;
    hijri?: boolean;
  };
  loopScale?: number;
  clockTextScale?: number;
  boardTextScale?: number;
  clockScale?: number;
  boardScale?: number;
  loopBranding?: 'paired' | 'school';
  loopSchoolName?: string;
  showTechQuotes?: boolean;
  news?: import('./news').NewsSettings;
  animateClock?: boolean;
  recognition?: RecognitionBoard;
  timetable?: Timetable;
  timetableSeason?: 'summer' | 'winter' | 'custom';
  background: string;
  backgroundImage?: string;
  slideshow?: import('./slideshow').Slideshow;
  loopAppearance?: import('./loopAppearance').LoopAppearance;
  centerPhoto?: { ratio?: string; shape?: string; width?: number };
  mediaSlideshow?: import('./slideshow').Slideshow;
  centerSlideshow?: import('./slideshow').Slideshow;
  color: string;
  accent: string;
  font: string;
  fontSize: number;
  radius: number;
  fit: 'cover' | 'contain' | 'fill';
  imageX: number;
  imageY: number;
  imageW: number;
  imageH: number;
  textX: number;
  textY: number;
  textW: number;
  spacing: number;
  align?: 'left' | 'center' | 'right';
  calendar?: 'gregory' | 'islamic' | 'both';
};

export type School = { name: string; tagline: string; logo_url: string | null };

export type Screen = {
  id: string;
  name: string;
  template: Partial<Template>;
  draft: Content | null;
  updated_at: string;
};

export type Post = {
  id: string;
  screen_id: string;
  content: Content;
  publish_at: string; // YYYY-MM-DD
  created_at: string;
};

export type Preset = { id: string; name: string; content: Content; sort_order: number };

export type Device = {
  token: string;
  code: string;
  screen_id: string | null;
  label: string | null;
  paired_at: string | null;
  last_seen_at: string | null;
  /** Set by tv_report_status (migration 0011); absent until it is installed. */
  status?: import('./tvWatchdog').DeviceStatus | null;
  status_at?: string | null;
};

export type TvState =
  | { status: 'unknown' }
  | { status: 'pending'; code: string }
  | {
      status: 'paired';
      screen: { id: string; name: string; template: Partial<Template>; updated_at: string };
      school: School;
      post: { id: string; content: Content; publish_at: string; created_at: string } | null;
      version: string;
    };

export const WORKSPACE_PHOTO = '/workspace.jpg';

export const initialContent: Content = {
  title: 'التوعية بالأمن السيبراني',
  subtitle: 'عادات بسيطة، حماية أكبر.',
  body: 'احمِ حساباتك، وفكّر قبل أن تضغط.\nحافظ على أمان عالمك الرقمي.',
  badge: 'موضوع اليوم',
  footer: 'تعلّم باستمرار، وتواصل بأمان.',
  image: WORKSPACE_PHOTO,
  secondary: '',
  qr: '',
  logo: '',
  autoDate: true,
  date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' }),
  showSubtitle: true,
  showFooter: true,
  showBadge: true,
  showSecondary: false,
  showQR: false,
};

export const defaultTemplate: Template = {
  schoolX: 55,
  schoolY: 6,
  schoolW: 39,
  schoolScale: 100,
  background: '#f2f6ff',
  color: '#254d80',
  accent: '#4b91f7',
  font: 'Cairo',
  fontSize: 100,
  radius: 18,
  fit: 'cover',
  imageX: 6,
  imageY: 21,
  imageW: 38,
  imageH: 64,
  textX: 49,
  textY: 30,
  textW: 45,
  spacing: 1,
  align: 'right',
  calendar: 'gregory',
};

export const defaultSchool: School = {
  name: 'الموهوبين التقنية الثانوية بجدة - بنين',
  tagline: 'علمٌ ينفع، وأثرٌ يبقى.',
  logo_url: null,
};

export const riyadhToday = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });

export type LoopText = {
  id: string;
  text: string;
  font: string;
  size: number;
  width: number;
  x: number;
  y: number;
  color: string;
  weight: number;
  align: 'right' | 'center' | 'left';
};
export type LoopHtml = {
  id: string;
  name: string;
  html: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 'back' sits behind the clock and cards; 'front' sits on top of them. */
  layer: 'back' | 'front';
  opacity: number;
  hidden?: boolean;
};
/** Fonts for custom text: Arabic, English, or both. */
export const TEXT_FONTS: [family: string, label: string][] = [
  ['Helvetica Neue W23', 'هلفتيكا نيو W23 · عربي + English'],
  ['Cairo', 'Cairo · عربي + English'],
  ['Tajawal', 'تجوال · عربي + English'],
  ['Changa', 'Changa · عربي + English'],
  ['Noto Sans Arabic', 'نوتو · عربي'],
  ['SchoolArabic', 'خط المدرسة · عربي'],
  ['Amiri', 'أميري · عربي كلاسيكي'],
  ['Reem Kufi', 'ريم كوفي · عربي كوفي'],
  ['Poppins', 'Poppins · English'],
  ['Montserrat', 'Montserrat · English'],
  ['Playfair Display', 'Playfair · English serif'],
  ['DM Sans', 'DM Sans · English'],
];
