/**
 * The publish moment: the draft picture travels from the big monitor (or the phone's dock
 * thumbnail) into the on-air monitor. Purely visual: a clone of what is already on the page.
 */
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const onScreen = (el: Element) => {
  const box = el.getBoundingClientRect();
  return box.width > 0 && box.bottom > 80 && box.top < window.innerHeight - 40;
};

export async function flyToAir(root: HTMLElement | null) {
  if (!root || calm() || document.hidden) return;
  const source = [...root.querySelectorAll<HTMLElement>('[data-fly-from]')].find(onScreen);
  const goal = root.querySelector<HTMLElement>('[data-fly-to]');
  if (!source || !goal) return;
  const from = source.getBoundingClientRect();
  const to = goal.getBoundingClientRect();
  if (!to.width) return;
  const ghost = document.createElement('div');
  ghost.className = 'cr-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  Object.assign(ghost.style, {
    left: from.left + 'px',
    top: from.top + 'px',
    width: from.width + 'px',
    height: from.height + 'px',
  });
  const picture = source.cloneNode(true) as HTMLElement;
  picture.removeAttribute('data-fly-from');
  // A cloned player would start loading again.
  picture.querySelectorAll('video, audio, iframe').forEach((media) => media.remove());
  ghost.append(picture);
  root.append(ghost);
  const move = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
  const flight = ghost.animate(
    [
      { transform: 'none', offset: 0 },
      { transform: 'scale(0.96)', offset: 0.22 },
      { transform: move, offset: 1 },
    ],
    { duration: 780, easing: 'cubic-bezier(0.5, 0, 0.15, 1)', fill: 'forwards' },
  );
  await Promise.race([
    flight.finished.catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 1200)),
  ]);
  ghost.remove();
}
