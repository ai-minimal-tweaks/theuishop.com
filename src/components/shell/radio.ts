/**
 * The shop radio: a small, cheerful loop written for this site and played by
 * the browser itself. There is no audio file to download.
 *
 * `onBeat` runs at the moment each half beat is heard, so things can move with it.
 */
const TEMPO = 104;
const HALF = 60 / TEMPO / 2;
const hz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

/* Eight bars. Each has a bass note and a chord; all written as MIDI note numbers. */
const BARS: [number, number[]][] = [
  [41, [57, 60, 64]], [38, [57, 60, 65]], [43, [58, 62, 65]], [36, [58, 62, 64]],
  [41, [57, 60, 64]], [45, [55, 60, 64]], [46, [58, 62, 65]], [36, [58, 62, 67]],
];
/* One bell note per half beat, eight to a bar. 0 is a rest. */
const TUNE = [
  72, 0, 76, 0, 77, 76, 0, 72, 0, 0, 74, 0, 72, 0, 69, 0, 70, 0, 74, 0, 77, 0, 79, 77, 0, 76, 0, 74, 0, 72, 0, 0,
  81, 0, 79, 0, 77, 76, 0, 77, 0, 0, 76, 0, 72, 0, 74, 0, 77, 0, 74, 0, 70, 0, 74, 0, 76, 0, 79, 0, 72, 0, 0, 0,
];

export type Radio = { play: () => void; hush: () => void; pluck: (i: number) => void; close: () => void };

export function makeRadio(onBeat: (half: number) => void): Radio {
  const ctx = new AudioContext(), out = ctx.createGain(), soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 5200;
  out.gain.value = 0;
  soft.connect(out).connect(ctx.destination);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate), data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  let timer: ReturnType<typeof setInterval> | undefined, sleep: ReturnType<typeof setTimeout> | undefined, half = 0, next = 0;
  const later = new Set<ReturnType<typeof setTimeout>>();

  const note = (at: number, n: number, type: OscillatorType, loud: number, long: number, attack = 0.006) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz(n);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(soft);
    o.start(at);
    o.stop(at + long + 0.02);
  };
  const bell = (at: number, n: number, loud: number) => {
    note(at, n, "sine", loud, 0.85);
    note(at, n + 12, "sine", loud * 0.28, 0.35);
  };
  const shake = (at: number, loud: number) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss;
    f.type = "highpass";
    f.frequency.value = 6500;
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.055);
    s.connect(f).connect(g).connect(soft);
    s.start(at);
  };
  const write = (h: number, at: number) => {
    const [bass, chord] = BARS[Math.floor(h / 8) % BARS.length], k = h % 8;
    if (k === 0 || k === 3 || k === 4 || k === 7) note(at, k === 3 || k === 7 ? bass + 7 : bass, "triangle", 0.26, k === 0 || k === 4 ? 0.42 : 0.24);
    if (k === 2 || k === 5) chord.forEach((n) => note(at, n, "triangle", 0.05, 0.34, 0.012));
    shake(at, k % 2 ? 0.05 : 0.025);
    const t = TUNE[h % TUNE.length];
    if (t) bell(at, t, 0.12);
  };
  const plan = () => {
    // After a stall, carry on from now instead of cramming in everything that was missed.
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.18) {
      const h = half++;
      write(h, next);
      const id = setTimeout(() => {
        later.delete(id);
        onBeat(h);
      }, Math.max(0, (next - ctx.currentTime) * 1000));
      later.add(id);
      next += HALF;
    }
  };
  const fade = (to: number, secs: number) => {
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setTargetAtTime(to, ctx.currentTime, secs / 3);
  };
  return {
    play() {
      clearTimeout(sleep);
      void ctx.resume();
      fade(0.5, 0.5);
      if (!timer) {
        timer = setInterval(plan, 60);
        plan();
      }
    },
    /** Fades away, then lets the sound card rest. */
    hush() {
      fade(0, 0.35);
      clearInterval(timer);
      timer = undefined;
      later.forEach(clearTimeout);
      later.clear();
      clearTimeout(sleep);
      sleep = setTimeout(() => void ctx.suspend(), 700);
    },
    pluck: (i) => bell(ctx.currentTime, [72, 74, 76, 79, 81, 84][i % 6], 0.16),
    close() {
      clearInterval(timer);
      clearTimeout(sleep);
      later.forEach(clearTimeout);
      void ctx.close();
    },
  };
}
