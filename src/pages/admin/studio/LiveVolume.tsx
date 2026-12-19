import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useRemoteMedia } from '@/lib/remoteMedia';

/**
 * «صوت الشاشة» on Today: the live volume of the selected screen's displays. It is not part of the
 * draft: moving it sends one debounced `set volume` command to this screen only, with no save and
 * no publish. Opening Today never asks the TV for anything (`watch: false`, read only).
 * Mount with `key={screenId}` so a screen switch never carries a level over.
 */
export function LiveVolume({ screen }: { screen: string }) {
  const remote = useRemoteMedia(screen, '', { watch: false });
  const [volume, setVolume] = useState(1);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editing = useRef(false);
  useEffect(() => {
    if (remote.state && !editing.current) setVolume(remote.state.volume);
  }, [remote.state?.volume]);
  useEffect(
    () => () => {
      if (debounce.current) clearTimeout(debounce.current);
    },
    [],
  );
  return (
    <div className="cs-live-volume">
      <label className="cs-live-volume-label">
        <span>
          <Volume2 size={17} aria-hidden="true" />
          صوت الشاشة
          <b dir="ltr">{Math.round(volume * 100)}٪</b>
        </span>
        <input
          aria-label="صوت الشاشة المباشر"
          type="range"
          min="0"
          max="1"
          step=".01"
          value={volume}
          disabled={!remote.state}
          onChange={(event) => {
            const value = +event.target.value;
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
          }}
        />
      </label>
      {remote.error ? (
        <small role="alert">{remote.error}</small>
      ) : (
        <small>{remote.state ? 'يتغير على التلفاز فورًا، دون حفظ أو نشر.' : 'بانتظار حالة الشاشة…'}</small>
      )}
    </div>
  );
}
