import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  MonitorSmartphone,
  Pause,
  Play,
  Plus,
  Presentation,
  Radio,
  Send,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Screen } from '@/components/Screen';
import { useRemoteMedia } from '@/lib/remoteMedia';
import { PeerVideoSender } from '../PeerVideoSender';
import { useAdmin } from '../store';
import { RemoteDeviceReports } from '../studio/RemoteDeviceReports';
import { Card, FoldCard } from './Card';
import { Devices } from './Devices';
import { TvFrame } from './Tv';
import { ago, count, num } from './words';
import { Stage } from './Stage';

/**
 * The real television, by remote control. The monitor shows what was published; the buttons under
 * it act on the paired TVs at once and never touch the draft.
 */
export function ScreenPage() {
  const { data } = useAdmin();
  return data ? <Remote key={data.screen.id} /> : null;
}

const stamp = (value: number) =>
  num(Math.floor(value / 60)) + ':' + num(Math.floor(value % 60)).padStart(2, num(0));

function Remote() {
  const { data, setModal, setTab } = useAdmin();
  const { screen, current: post, devices } = data!;
  const playlist = !!(
    post?.content.videoPlaylist?.enabled && post.content.videoPlaylist.items.length
  );
  const presenting = ['show', 'presentation'].includes(screen.template.displayMode || '');
  const remote = useRemoteMedia(screen.id);
  const [volume, setVolume] = useState(1);
  const [seeking, setSeeking] = useState<number | null>(null);
  const [target, setTarget] = useState<'video' | 'audio' | 'all'>('all');
  const [now, setNow] = useState(Date.now());
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editing = useRef(false);
  useEffect(() => {
    if (remote.state && !editing.current) setVolume(remote.state.volume);
  }, [remote.state?.volume]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, []);
  const state = remote.state;
  const reports = Object.entries(state?.reports || {}).sort(([, a], [, b]) => b.at - a.at);
  const live = reports.find(([, report]) => now - report.at < 15000)?.[1];
  const track = target === 'audio' ? live?.audio : target === 'video' ? live?.video : live;
  const send = (input: Record<string, unknown>) => void remote.send(input).catch(() => {});
  const seek = (mode: 'relative' | 'absolute', seconds: number) =>
    send({ action: 'seek', mode, seconds, target });
  const changeVolume = (value: number) => {
    editing.current = true;
    setVolume(value);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      void remote
        .send({ action: 'set', patch: { volume: value } })
        .catch(() => {})
        .finally(() => {
          editing.current = false;
        });
    }, 200);
  };
  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return (
    <div className="cr-room">
      <Stage label="التحكم عن بعد بالشاشة">
        <div className="cr-stage-bar">
          <span className={'cr-tag' + (live ? ' live' : '')}>
            {live && <i aria-hidden="true" />}
            {live ? 'الشاشة متصلة' : 'بانتظار جهاز العرض'}
          </span>
          <span className="cr-stage-note">
            {post ? 'نُشر ' + ago(post.created_at) : 'لم يُنشر محتوى بعد'}
          </span>
        </div>
        <TvFrame glow={screen.template.background}>
          {post ? (
            <Screen content={post.content} template={screen.template} school={data!.school} />
          ) : (
            <div className="cr-tv-off">
              <b>الشاشة فارغة</b>
              <button type="button" className="cr-btn" onClick={() => setTab('الرئيسية')}>
                اكتب أول رسالة
                <ArrowLeft size={17} aria-hidden="true" />
              </button>
            </div>
          )}
        </TvFrame>
        <div
          className="cr-remote"
          id="screen-remote"
          tabIndex={-1}
          role="group"
          aria-label="التشغيل والصوت"
        >
          <div className="cr-remote-seek">
            <span>{stamp(seeking ?? track?.position ?? 0)}</span>
            <input
              dir="ltr"
              aria-label="موضع التشغيل على الشاشة"
              type="range"
              min="0"
              max={track?.duration || 0}
              step=".1"
              disabled={!track?.duration}
              value={Math.min(seeking ?? track?.position ?? 0, track?.duration || 0)}
              style={
                {
                  '--cr-fill': track?.duration
                    ? (seeking ?? track.position ?? 0) / track.duration
                    : 0,
                } as React.CSSProperties
              }
              onChange={(event) => setSeeking(+event.target.value)}
              onPointerUp={(event) => {
                seek('absolute', +event.currentTarget.value);
                setSeeking(null);
              }}
              onKeyUp={(event) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                seek('absolute', +event.currentTarget.value);
                setSeeking(null);
              }}
            />
            <span>{stamp(track?.duration || 0)}</span>
          </div>
          {/* Media keys read left to right everywhere, like the remote in your hand. */}
          <div className="cr-remote-keys" dir="ltr">
            <button
              type="button"
              className="cr-key"
              aria-label="السابق في القائمة"
              title="السابق في القائمة"
              disabled={!state || !playlist}
              onClick={() => send({ action: 'previous' })}
            >
              <SkipBack size={22} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="cr-key"
              aria-label="رجوع ١٠ ثوانٍ على الشاشة"
              title="رجوع ١٠ ثوانٍ"
              disabled={!state || !track?.duration}
              onClick={() => seek('relative', -10)}
            >
              <span aria-hidden="true">−١٠</span>
            </button>
            <button
              type="button"
              className="cr-key play"
              aria-label={state?.paused ? 'تشغيل الشاشة عن بعد' : 'إيقاف الشاشة مؤقتًا عن بعد'}
              disabled={!state}
              onClick={() => send({ action: 'set', patch: { paused: !state?.paused } })}
            >
              {state?.paused ? (
                <Play size={30} aria-hidden="true" />
              ) : (
                <Pause size={30} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="cr-key"
              aria-label="تقديم ١٠ ثوانٍ على الشاشة"
              title="تقديم ١٠ ثوانٍ"
              disabled={!state || !track?.duration}
              onClick={() => seek('relative', 10)}
            >
              <span aria-hidden="true">+١٠</span>
            </button>
            <button
              type="button"
              className="cr-key"
              aria-label="التالي في القائمة"
              title="التالي في القائمة"
              disabled={!state || !playlist}
              onClick={() => send({ action: 'next' })}
            >
              <SkipForward size={22} aria-hidden="true" />
            </button>
          </div>
          <div className="cr-remote-volume">
            <button
              type="button"
              className="cr-icon"
              aria-label={volume === 0 ? 'إعادة الصوت' : 'كتم صوت الشاشة'}
              disabled={!state}
              onClick={() => changeVolume(volume === 0 ? 0.7 : 0)}
            >
              <VolumeIcon size={21} aria-hidden="true" />
            </button>
            <input
              dir="ltr"
              aria-label="مستوى صوت الشاشة عن بعد"
              type="range"
              min="0"
              max="1"
              step=".01"
              value={volume}
              disabled={!state}
              style={{ '--cr-fill': volume } as React.CSSProperties}
              onChange={(event) => changeVolume(+event.target.value)}
            />
            <output>{num(Math.round(volume * 100))}٪</output>
          </div>
          <div className="cr-remote-foot">
            <label>
              <span>الأزرار تتحكم في</span>
              <select
                aria-label="الوسائط المراد التحكم بها"
                value={target}
                onChange={(event) => setTarget(event.target.value as typeof target)}
              >
                <option value="all">الفيديو وصوت الخلفية</option>
                <option value="video">الفيديو فقط</option>
                <option value="audio">الصوت فقط</option>
              </select>
            </label>
            <p role="status">
              {remote.pending
                ? 'جارٍ إرسال الأمر…'
                : live
                  ? 'تصل الأوامر إلى التلفاز فورًا، دون نشر.'
                  : 'لا تقرير من التلفاز الآن. تُطبَّق إعدادات الصوت والإيقاف عند اتصاله.'}
            </p>
          </div>
          {remote.error && (
            <p className="cr-note warn" role="alert">
              {remote.error}
            </p>
          )}
        </div>
      </Stage>

      <section className="cr-panel" aria-label="الأجهزة والحالة">
        {presenting && (
          <div className="cr-callout" role="note">
            <Presentation size={22} aria-hidden="true" />
            <div>
              <b>الشاشة في عرض تقديمي</b>
              <p>الشرائح وفيديو العرض تُدار من «العروض». الأزرار هنا للصوت العام والتنزيلات.</p>
            </div>
            <div className="cr-callout-actions">
              <button type="button" className="cr-btn primary" onClick={() => setTab('العروض')}>
                فتح العروض
                <ArrowLeft size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        <div className="cr-cards">
          <Card
            id="screen-devices"
            title="الأجهزة المرتبطة"
            icon={MonitorSmartphone}
            aside={
              <button
                type="button"
                className={'cr-btn compact' + (devices.length ? '' : ' primary')}
                onClick={() => setModal('pair')}
              >
                <Plus size={16} aria-hidden="true" />
                ربط تلفاز
              </button>
            }
          >
            <Devices />
          </Card>
          <FoldCard
            title="تقارير التشغيل"
            icon={Radio}
            value={
              reports.length
                ? count(reports.length, ['تقرير واحد', 'تقريران', 'تقارير', 'تقريرًا'])
                : 'بانتظار أول تقرير'
            }
          >
            <RemoteDeviceReports reports={reports} now={now} />
          </FoldCard>
          <FoldCard
            title="تنزيل الملفات على التلفاز"
            icon={Download}
            value={state?.downloadsPaused ? 'متوقف مؤقتًا' : 'يعمل'}
          >
            <p className="cr-note">
              يُنزِّل التلفاز الملفات قبل عرضها حتى لا تتقطع. أوقفه مؤقتًا إن كان الإنترنت بطيئًا.
            </p>
            <button
              type="button"
              className="cr-btn"
              disabled={!state}
              onClick={() =>
                send({ action: 'set', patch: { downloadsPaused: !state?.downloadsPaused } })
              }
            >
              {state?.downloadsPaused ? (
                <Play size={17} aria-hidden="true" />
              ) : (
                <Pause size={17} aria-hidden="true" />
              )}
              {state?.downloadsPaused ? 'متابعة تنزيلات الشاشة' : 'إيقاف تنزيلات الشاشة مؤقتًا'}
            </button>
          </FoldCard>
          <FoldCard title="إرسال فيديو مباشرة" icon={Send} value="من هذا الجهاز، دون رفعه للإنترنت">
            <PeerVideoSender />
          </FoldCard>
        </div>
      </section>
    </div>
  );
}
