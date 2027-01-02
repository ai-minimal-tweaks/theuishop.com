/**
 * Quiet music to read by, made by the browser as it goes: long, soft chords and
 * now and then a single bell with an echo. It never repeats exactly and there is
 * no audio file to download.
 */
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [[41, 57, 60, 64, 67], [45, 55, 60, 64, 71], [38, 57, 60, 65, 69], [43, 55, 59, 62, 69]];
const BELLS = [72, 74, 76, 79, 81, 84];
const BAR = 7.5;

export type Calm = { play: () => void; hush: () => void; rustle: () => void; close: () => void };

export function makeCalm(): Calm {
  const ctx = new AudioContext(), out = ctx.createGain(), soft = ctx.createBiquadFilter(), echo = ctx.createDelay(2), again = ctx.createGain(), wet = ctx.createGain();
  out.gain.value = 0;
  soft.type = "lowpass";
  soft.frequency.value = 1500;
  echo.delayTime.value = 0.62;
  again.gain.value = 0.46;
  wet.gain.value = 0.5;
  soft.connect(out);
  soft.connect(echo);
  echo.connect(again).connect(echo);
  echo.connect(wet).connect(out);
  out.connect(ctx.destination);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate), data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  let timer: ReturnType<typeof setInterval> | undefined, sleep: ReturnType<typeof setTimeout> | undefined, bar = 0, next = 0;
  const tone = (at: number, n: number, type: OscillatorType, loud: number, rise: number, long: number, drift = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz(n);
    o.detune.value = drift;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + rise);
    g.gain.setTargetAtTime(0, at + rise, (long - rise) / 3.2);
    o.connect(g).connect(soft);
    o.start(at);
    o.stop(at + long + 1.5);
  };
  const plan = () => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.08;
    while (next < ctx.currentTime + 1.2) {
      const chord = CHORDS[bar % CHORDS.length];
      chord.forEach((n, i) => {
        tone(next + i * 0.05, n, i ? "triangle" : "sine", i ? 0.05 : 0.14, 2.4, BAR * 1.35, -5);
        if (i) tone(next + i * 0.05, n, "sine", 0.045, 2.8, BAR * 1.35, 6);
      });
      for (let k = 0; k < 2 + (bar % 2); k++) if (Math.random() < 0.8) tone(next + 0.9 + k * 2.1 + Math.random() * 0.7, BELLS[Math.floor(Math.random() * BELLS.length)], "sine", 0.055, 0.02, 2.6);
      bar++;
      next += BAR;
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
      fade(0.55, 2.5);
      if (!timer) {
        timer = setInterval(plan, 400);
        plan();
      }
    },
    hush() {
      fade(0, 0.8);
      clearInterval(timer);
      timer = undefined;
      clearTimeout(sleep);
      sleep = setTimeout(() => void ctx.suspend(), 1300);
    },
    /** The brush of a page being turned. */
    rustle() {
      if (ctx.state !== "running") return;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), at = ctx.currentTime;
      s.buffer = hiss;
      f.type = "bandpass";
      f.Q.value = 0.7;
      f.frequency.setValueAtTime(1800, at);
      f.frequency.exponentialRampToValueAtTime(5200, at + 0.35);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.055, at + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
      s.connect(f).connect(g).connect(out);
      s.start(at);
    },
    close() {
      clearInterval(timer);
      clearTimeout(sleep);
      void ctx.close();
    },
  };
}
