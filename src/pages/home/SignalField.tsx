import { useEffect, useRef, type RefObject } from 'react';
import { useTheme } from '@/lib/theme';

/*
 * The hero's dot field. Publishing on the depicted TV sends a wave through it, and dots near the
 * pointer swell. Dots under text ([data-clear]) are left out. It draws only while something moves.
 */
const SPEED = 0.75; // px per ms
const BAND = 95;

export function SignalField({
  pulse,
  on,
}: {
  /** Filled with a function that sends one wave. */
  pulse: RefObject<() => void>;
  on: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  useEffect(() => {
    const canvas = ref.current;
    const hero = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !hero || !ctx) return;
    const ink = getComputedStyle(hero).color;
    let dots: [x: number, y: number, distance: number][] = [];
    let width = 0,
      height = 0,
      reach = 0,
      frame = 0;
    let waves: number[] = [];
    const pointer = { x: 0, y: 0, power: 0, target: 0 };

    const layout = () => {
      const box = hero.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      width = box.width;
      height = box.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const inside = (el: Element, pad: number) => {
        const r = el.getBoundingClientRect();
        return [
          r.left - box.left - pad,
          r.top - box.top - pad,
          r.right - box.left + pad,
          r.bottom - box.top + pad,
        ];
      };
      const clear = [...hero.querySelectorAll('[data-clear]')].map((el) => inside(el, 14));
      const source = hero.querySelector('.home-tv');
      const [l, t, r, b] = source ? inside(source, 0) : [0, 0, width, height];
      const cx = (l + r) / 2,
        cy = (t + b) / 2;
      const gap = width < 700 ? 22 : 28;
      dots = [];
      for (let y = gap / 2; y < height; y += gap)
        for (let x = gap / 2; x < width; x += gap)
          if (!clear.some((c) => x > c[0] && x < c[2] && y > c[1] && y < c[3]))
            dots.push([x, y, Math.hypot(x - cx, y - cy)]);
      reach = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
    };

    const draw = (now: number) => {
      frame = 0;
      waves = waves.filter((start) => (now - start) * SPEED < reach + BAND * 2);
      pointer.power += (pointer.target - pointer.power) * 0.12;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = ink;
      for (const [x, y, distance] of dots) {
        let lift = 0;
        for (const start of waves) {
          const front = (now - start) * SPEED;
          const off = (distance - front) / BAND;
          if (off > -3 && off < 3) lift += Math.exp(-off * off) * (1 - (front / reach) * 0.65);
        }
        if (pointer.power > 0.01) {
          const near = Math.hypot(x - pointer.x, y - pointer.y) / 120;
          if (near < 2.5) lift += Math.exp(-near * near) * pointer.power * 0.8;
        }
        lift = Math.max(0, Math.min(1, lift));
        ctx.globalAlpha = 0.2 + lift * 0.65;
        ctx.beginPath();
        ctx.arc(x, y, 1 + lift * 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (waves.length || Math.abs(pointer.target - pointer.power) > 0.01) request();
    };
    const request = () => {
      frame ||= requestAnimationFrame(draw);
    };

    layout();
    draw(performance.now());
    const observer = new ResizeObserver(() => {
      layout();
      draw(performance.now());
    });
    observer.observe(hero);
    void document.fonts?.ready.then(() => {
      if (!canvas.isConnected) return;
      layout();
      request();
    });
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const box = hero.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.target = 1;
      request();
    };
    const leave = () => {
      pointer.target = 0;
      request();
    };
    pulse.current = () => {
      if (!on) return;
      waves.push(performance.now());
      request();
    };
    if (on) {
      hero.addEventListener('pointermove', move);
      hero.addEventListener('pointerleave', leave);
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', leave);
      pulse.current = () => {};
    };
  }, [on, pulse, theme]);
  return <canvas ref={ref} className="home-field" aria-hidden="true" />;
}
