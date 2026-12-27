import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarPlus,
  Compass,
  CornerDownLeft,
  Feather,
  Layers,
  Maximize2,
  MonitorPlay,
  MonitorSmartphone,
  School,
  Search,
  SlidersHorizontal,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { SIMPLE_PATH } from '@/lib/simpleMode';
import { moreGroups, navigation } from '../navigation';
import { useAdmin } from '../store';
import { useRoom } from './context';
import { places, score } from './searchIndex';

type Result = {
  key: string;
  group: string;
  title: string;
  where?: string;
  words: string;
  icon: LucideIcon;
  run: () => void;
};

/** Search for any page, setting, screen or action. Choosing a result only opens it. */
export function Finder({ onClose }: { onClose: () => void }) {
  const { permissions } = useAuth();
  const { data, setModal } = useAdmin();
  const room = useRoom();
  const route = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      // A chosen page moves focus itself; only give it back when nothing else took it.
      if (opener?.isConnected && document.activeElement === document.body)
        opener.focus({ preventScroll: true });
    };
  }, []);

  const all = useMemo<Result[]>(() => {
    const admin = permissions.admin;
    const examMode = data?.screen.template.displayMode === 'exam';
    const pages: Result[] = navigation
      .filter((item) => !('admin' in item && item.admin) || admin)
      .map((item) => ({
        key: 'page-' + item.label,
        group: 'الصفحات',
        title: item.label,
        words: '',
        icon: item.icon,
        run: () => room.go(item.label === 'المزيد' ? 'المزيد' : item.tabs[0]),
      }));
    const more: Result[] = moreGroups
      .flatMap((group) => group.items)
      .filter((item) => (!item.admin || admin) && (!item.news || permissions.news))
      .map((item) => ({
        key: 'more-' + item.key,
        group: 'الصفحات',
        title: item.title,
        where: item.hint,
        words: item.hint,
        icon: item.icon,
        run: () => {
          if (!item.href) return room.go(item.tab!, { anchor: item.anchor });
          if (item.href === '/news' || item.href === SIMPLE_PATH) route(item.href);
          else location.assign(item.href);
        },
      }));
    const actions: (Result | false)[] = [
      {
        key: 'schedule',
        group: 'إجراءات',
        title: 'جدولة المسودة ليوم قادم',
        words: 'موعد تاريخ نشر لاحقا',
        icon: CalendarPlus,
        run: () => room.schedule(),
      },
      {
        key: 'pair',
        group: 'إجراءات',
        title: 'ربط تلفاز جديد',
        words: 'جهاز تلفزيون رمز اضافة',
        icon: MonitorSmartphone,
        run: () => setModal('pair'),
      },
      examMode && {
        key: 'exam',
        group: 'إجراءات',
        title: 'اللجان والحضور والغياب',
        where: 'اليوم · وضع الاختبارات',
        words: 'اختبار مادة وقت مؤقت تمديد طلاب غائبون لجنة',
        icon: UsersRound,
        run: () => room.go('الرئيسية', { anchor: 'exam-halls' }),
      },
      admin && {
        key: 'mode',
        group: 'إجراءات',
        title: 'تغيير نوع العرض',
        words: 'وضع يومي حصص شرائح فيديو تقديم اختبارات لجان مؤقت غياب',
        icon: Layers,
        run: room.openModes,
      },
      admin && {
        key: 'identity',
        group: 'إجراءات',
        title: 'اسم المدرسة وشعارها',
        words: 'هوية لوجو logo تعديل',
        icon: School,
        run: () => setModal('school-identity'),
      },
      {
        key: 'preview',
        group: 'إجراءات',
        title: 'تكبير معاينة المسودة',
        words: 'عرض شاشة كاملة',
        icon: Maximize2,
        run: () => setModal('preview'),
      },
      {
        key: 'welcome',
        group: 'إجراءات',
        title: 'إعادة البداية والتدريب',
        words: 'مساعدة شرح تعلم ترحيب جولة',
        icon: Compass,
        run: room.openWelcome,
      },
      {
        key: 'simple-mode',
        group: 'إجراءات',
        title: 'الانتقال إلى الوضع البسيط',
        words: 'سهل',
        icon: Feather,
        run: () => route(SIMPLE_PATH),
      },
    ];
    return [
      ...pages,
      ...actions.filter((item): item is Result => !!item),
      ...places
        .filter((place) => !place.admin || admin)
        .map((place) => ({
          key: 'place-' + place.title,
          group: 'الإعدادات',
          title: place.title,
          where: place.where,
          words: place.words + ' ' + place.where,
          icon: SlidersHorizontal,
          run: () => room.go(place.tab, { anchor: place.anchor, section: place.section }),
        })),
      ...more.filter((item) => item.key !== 'more-simple'),
      ...(data?.screens || [])
        .filter((screen) => screen.id !== data?.screen.id)
        .map((screen) => ({
          key: 'screen-' + screen.id,
          group: 'الشاشات',
          title: screen.name,
          where: 'الانتقال إلى هذه الشاشة',
          words: 'شاشة انتقال تبديل',
          icon: MonitorPlay,
          run: () => room.switchScreen(screen.id),
        })),
    ];
  }, [permissions, data, room, route, setModal]);

  const results = useMemo(() => {
    if (!query.trim())
      return all.filter(
        (item) =>
          ['الصفحات', 'إجراءات', 'الشاشات'].includes(item.group) && !item.key.startsWith('more-'),
      );
    return all
      .map((item) => ({ item, rank: score(query, item.title, item.words) }))
      .filter(({ rank }) => rank > 0)
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 12)
      .map(({ item }) => item);
  }, [all, query]);
  const current = Math.min(active, results.length - 1);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [current, results]);

  const choose = (result?: Result) => {
    if (!result) return;
    onClose();
    // After the dialog has closed, so the page (or the next dialog) can take focus.
    setTimeout(result.run);
  };
  return (
    <dialog
      ref={dialog}
      className="cr-finder"
      dir="rtl"
      aria-label="البحث في اللوحة"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => !dialog.current?.open && onClose()}
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="cr-finder-body">
        <div className="cr-finder-box">
          <Search size={21} aria-hidden="true" />
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={id}
            aria-activedescendant={results.length ? id + current : undefined}
            aria-autocomplete="list"
            aria-label="ابحث عن صفحة أو إعداد"
            enterKeyHint="go"
            autoComplete="off"
            placeholder="الشعار، الصوت، أوقات الحصص…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                const step = event.key === 'ArrowDown' ? 1 : -1;
                if (results.length) setActive((current + step + results.length) % results.length);
              } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                choose(results[current]);
              }
            }}
          />
          <button type="button" className="cr-icon" aria-label="إغلاق البحث" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="cr-finder-list" ref={list} id={id} role="listbox" aria-label="النتائج">
          {results.map((item, index) => {
            const Icon = item.icon;
            const heading = !query.trim() && item.group !== results[index - 1]?.group;
            return (
              <div key={item.key} role="presentation">
                {heading && (
                  <p className="cr-finder-group" role="presentation">
                    {item.group}
                  </p>
                )}
                <div
                  id={id + index}
                  role="option"
                  aria-selected={index === current}
                  className="cr-finder-row"
                  onPointerMove={() => index !== current && setActive(index)}
                  onClick={() => choose(item)}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span>
                    <b>{item.title}</b>
                    {item.where && <small>{item.where}</small>}
                  </span>
                  <CornerDownLeft size={16} aria-hidden="true" />
                </div>
              </div>
            );
          })}
        </div>
        {!results.length && (
          <p className="cr-finder-empty" role="status">
            لا نتيجة لـ«{query}». جرّب كلمة أقصر، مثل «صوت» أو «شعار».
          </p>
        )}
      </div>
    </dialog>
  );
}
