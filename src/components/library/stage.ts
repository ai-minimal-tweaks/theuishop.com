/**
 * Decides when live previews may start. Booting one can take a whole frame or
 * more, so nothing starts or stops while the page is moving, they start one
 * after another, and only a few canvas scenes run at the same time.
 */
type Job = { canvas: boolean; start: () => void };

const QUIET = 170;
/** Pause after starting something, so two start-ups never share a frame. Scenes get longer. */
const GAP = 120;
const SCENE_GAP = 420;
const waiting = new Set<Job>();
let scenes = 0;
let calmAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let watching = false;

function watch() {
  if (watching) return;
  watching = true;
  // Let the page itself finish loading first.
  calmAt = performance.now() + 500;
  // Capturing, so sideways shelves count too.
  window.addEventListener("scroll", () => (calmAt = performance.now() + QUIET), { passive: true, capture: true });
}

const plan = (ms: number) => {
  clearTimeout(timer);
  timer = setTimeout(run, ms);
};

function run() {
  if (!waiting.size) return;
  const wait = calmAt - performance.now();
  if (wait > 0) return plan(wait + 1);
  const room = window.matchMedia("(pointer: coarse)").matches ? 1 : 3;
  const job = [...waiting].find((j) => !j.canvas || scenes < room);
  if (!job) return;
  waiting.delete(job);
  if (job.canvas) scenes++;
  job.start();
  plan(job.canvas ? SCENE_GAP : GAP);
}

/** Keeps previews waiting while something more important starts, for `ms` at most. Returns a way to let them go early. */
export function holdStage(ms: number) {
  watch();
  calmAt = Math.max(calmAt, performance.now() + ms);
  return () => {
    calmAt = performance.now() + QUIET;
    plan(0);
  };
}

/** Asks for a place on stage. Call the returned function to give it back. */
export function takeTurn(job: Job) {
  watch();
  waiting.add(job);
  plan(0);
  return () => {
    if (!waiting.delete(job) && job.canvas) scenes--;
    plan(0);
  };
}

/** Runs once the page has stopped moving, and not before `delay`. Returns a way to cancel. */
export function whenCalm(fn: () => void, delay = 0) {
  watch();
  let t: ReturnType<typeof setTimeout>;
  const go = () => {
    const wait = calmAt - performance.now();
    if (wait > 0) t = setTimeout(go, wait + 1);
    else fn();
  };
  t = setTimeout(go, delay);
  return () => clearTimeout(t);
}
