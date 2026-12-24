// One short hit per mask family, played when a mask goes on (user request 2026-12-23):
//   peking  gong "챙!" or clapper + gong "따닥-챙!"   bongsan  kkwaenggwari "갱!" or janggu "덩-기덕!"   kabuki  hyoshigi "딱- 딱!"
// The samples are computed here from struck-metal, membrane and wood modes, so no audio file is downloaded or licensed.
// Every hit is 0.3 to 0.6 s long even at the slowest playback rate: the random button gets pressed in quick succession.
(function () {
  const MAX = 0.565; // seconds in the buffer; 0.565 / 0.95 = 0.595 s
  const TAU = Math.PI * 2;

  function canvas(rate, seconds) {
    const data = new Float32Array(Math.floor(rate * seconds));
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    return {
      data, rnd,
      // decaying sine; glide = pitch factor reached at the end of the slide, rise = attack time
      mode(at, f, amp, decay, { glide = 1, slide = 0.12, rise = 0.0006 } = {}) {
        const start = Math.floor(at * rate), n = Math.min(data.length - start, Math.floor(decay * 7 * rate));
        let phase = rnd() * TAU;
        for (let i = 0; i < n; i++) {
          const t = i / rate;
          phase += TAU * f * (1 + (glide - 1) * (1 - Math.exp(-t / slide))) / rate;
          data[start + i] += amp * Math.exp(-t / decay) * Math.min(1, t / rise) * Math.sin(phase);
        }
      },
      // noise burst between lo and hi Hz (two one-pole filters)
      noise(at, amp, decay, lo, hi) {
        const start = Math.floor(at * rate), n = Math.min(data.length - start, Math.floor(decay * 7 * rate));
        const a = 1 - Math.exp(-TAU * hi / rate), b = 1 - Math.exp(-TAU * lo / rate);
        let low = 0, base = 0;
        for (let i = 0; i < n; i++) {
          low += a * (rnd() * 2 - 1 - low); base += b * (low - base);
          data[start + i] += amp * Math.exp(-i / rate / decay) * (low - base);
        }
      }
    };
  }

  // Opera gong: the pitch bends just after the stroke, and the high shimmer blooms a moment later than the hit
  function gong(c, at, amp) {
    c.noise(at, amp * 0.9, 0.008, 900, 9000);
    [[1, 1, 0.30], [1.004, 0.7, 0.28], [1.52, 0.55, 0.24], [2.03, 0.62, 0.22], [2.74, 0.5, 0.20], [3.41, 0.42, 0.18], [4.22, 0.36, 0.16]]
      .forEach(([k, a, d]) => c.mode(at, 545 * k, amp * 0.42 * a, d, { glide: 1.10, slide: 0.07, rise: 0.002 }));
    for (let i = 0; i < 44; i++) c.mode(at, 2300 + 7200 * c.rnd(), amp * 0.075, 0.09 + 0.13 * c.rnd(), { rise: 0.006 + 0.022 * c.rnd() });
    c.mode(at, 178, amp * 0.5, 0.11, { glide: 0.9, rise: 0.002 });
  }
  function clapper(c, at, amp) {
    c.noise(at, amp * 1.1, 0.0035, 1500, 9000);
    [[1420, 0.8, 0.014], [2380, 0.7, 0.011], [3650, 0.4, 0.008]].forEach(([f, a, d]) => c.mode(at, f, amp * a, d));
  }
  // Kkwaenggwari: small bright brass gong, slightly detuned pairs give the ringing beat
  function kkwaenggwari(c, at, amp) {
    c.noise(at, amp * 1.0, 0.006, 1500, 11000);
    [[930, 0.75, 0.17], [2140, 0.9, 0.15], [3280, 0.7, 0.13], [4470, 0.55, 0.11], [5960, 0.4, 0.09], [7550, 0.25, 0.07]]
      .forEach(([f, a, d]) => { c.mode(at, f, amp * 0.36 * a, d, { glide: 0.985 }); c.mode(at, f * 1.0065, amp * 0.28 * a, d * 0.9); });
  }
  const drumLow = (c, at, amp) => { // left head, struck with the round mallet
    c.mode(at, 128, amp * 1.0, 0.13, { glide: 0.72, slide: 0.05, rise: 0.0015 });
    c.mode(at, 205, amp * 0.45, 0.07, { glide: 0.8, slide: 0.04 }); c.noise(at, amp * 0.5, 0.01, 150, 1800);
  };
  const drumHigh = (c, at, amp) => { // right head, struck with the thin bamboo stick
    c.noise(at, amp * 1.3, 0.010, 900, 7500);
    [[430, 0.8, 0.045], [690, 0.55, 0.034], [1040, 0.4, 0.024], [1720, 0.25, 0.015]].forEach(([f, a, d]) => c.mode(at, f, amp * a, d, { glide: 0.94, slide: 0.03 }));
  };
  // Hyoshigi: two hard oak sticks; dry crack plus the first reflections of a stage
  function hyoshigi(c, at, amp) {
    const hit = (t, a) => {
      c.noise(t, a * 1.1, 0.0025, 1800, 12000);
      [[1870, 1, 0.026], [2790, 0.75, 0.020], [4310, 0.45, 0.013], [6240, 0.25, 0.009]].forEach(([f, k, d]) => c.mode(t, f, a * 0.62 * k, d));
    };
    hit(at, amp); [[0.019, 0.20], [0.034, 0.13], [0.053, 0.09], [0.081, 0.05]].forEach(([t, k]) => hit(at + t, amp * k));
  }

  const HITS = {
    peking: [
      { seconds: MAX, play: (c) => gong(c, 0, 1) },
      { seconds: MAX, play: (c) => { clapper(c, 0, 0.62); clapper(c, 0.068, 0.8); gong(c, 0.148, 1); } }
    ],
    bongsan: [
      { seconds: 0.5, play: (c) => { kkwaenggwari(c, 0, 1); drumLow(c, 0, 0.55); } },
      { seconds: MAX, play: (c) => { drumLow(c, 0, 1); drumHigh(c, 0, 0.6); drumHigh(c, 0.235, 0.45); drumHigh(c, 0.285, 0.95); kkwaenggwari(c, 0.285, 0.34); } }
    ],
    kabuki: [
      { seconds: 0.46, play: (c) => { hyoshigi(c, 0, 0.72); hyoshigi(c, 0.25, 1); } } // second clack lands as the head stops (미에)
    ]
  };

  const rendered = {}; // `${family}|${variant}|${rate}` → AudioBuffer
  function bufferFor(ctx, family, i) {
    const key = `${family}|${i}|${ctx.sampleRate}`;
    if (rendered[key]) return rendered[key];
    const rate = ctx.sampleRate, hit = HITS[family][i], c = canvas(rate, hit.seconds), d = c.data;
    hit.play(c);
    let peak = 0;
    const fade = Math.floor(rate * 0.09);
    for (let k = 0; k < d.length; k++) {
      const left = d.length - 1 - k;
      if (left < fade) d[k] *= 0.5 - 0.5 * Math.cos(Math.PI * left / fade); // no click and no ring past the end
      d[k] = Math.tanh(d[k] * 1.1); peak = Math.max(peak, Math.abs(d[k]));
    }
    for (let k = 0; k < d.length; k++) d[k] /= peak;
    const buffer = ctx.createBuffer(1, d.length, rate); buffer.copyToChannel(d, 0);
    return (rendered[key] = buffer);
  }

  let playing = null;
  window.MaskSounds = {
    families: Object.keys(HITS),
    last: null,
    // Plays the hit of a family. The previous one fades out in 25 ms, so quick presses never pile up.
    play(ctx, family) {
      if (!ctx || !HITS[family]) return false;
      const now = ctx.currentTime, variant = Math.floor(Math.random() * HITS[family].length);
      this.stop(ctx);
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = bufferFor(ctx, family, variant);
      src.playbackRate.value = 0.95 + Math.random() * 0.10; // same button twice should not sound like a machine
      gain.gain.value = 0.34;
      src.connect(gain); gain.connect(window.ChibiSettings ? ChibiSettings.output(ctx) : ctx.destination);
      src.start(now);
      const mine = (playing = { src, gain });
      src.onended = () => { gain.disconnect(); if (playing === mine) playing = null; };
      this.last = { family, variant, rate: src.playbackRate.value, seconds: src.buffer.duration / src.playbackRate.value };
      return true;
    },
    stop(ctx) {
      if (!playing) return;
      const { src, gain } = playing, now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(gain.gain.value, now); gain.gain.linearRampToValueAtTime(0, now + 0.025);
      try { src.stop(now + 0.03); } catch (e) { /* already ended */ }
      playing = null;
    },
    // Compute a family's samples ahead of the first press (called when its menu opens)
    prepare(ctx, family) { if (ctx && HITS[family]) HITS[family].forEach((h, i) => setTimeout(() => bufferFor(ctx, family, i), 40 * (i + 1))); },
    buffer: bufferFor
  };
})();
