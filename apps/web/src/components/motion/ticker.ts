// A single requestAnimationFrame loop shared by every running Scramble (DS §5.5: "a single rAF loop
// for all active instances"). Callbacks get the frame timestamp and return false when finished.
type Tick = (now: number) => boolean;

const active = new Set<Tick>();
let frame: number | null = null;

function loop(now: number) {
  for (const tick of [...active]) {
    if (!tick(now)) active.delete(tick);
  }
  frame = active.size > 0 ? requestAnimationFrame(loop) : null;
}

export function addTick(tick: Tick): () => void {
  active.add(tick);
  frame ??= requestAnimationFrame(loop);
  return () => {
    active.delete(tick);
  };
}
