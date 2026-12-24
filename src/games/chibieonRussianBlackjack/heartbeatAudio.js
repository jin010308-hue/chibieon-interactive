(function (root) {
  'use strict';

  function createHeartbeatAudio() {
    let context = null;
    let master = null;
    let timer = null;
    let enabled = true;
    let running = false;
    let intensity = 0.18;
    let beatIndex = 0;

    function ensureContext() {
      if (context) return context;
      const AudioContextCtor = root.AudioContext || root.webkitAudioContext;
      if (!AudioContextCtor) return null;
      context = new AudioContextCtor();
      master = context.createGain();
      master.gain.value = 0.0001;
      master.connect(root.ChibiSettings ? root.ChibiSettings.output(context) : context.destination);
      return context;
    }

    function thump(delay, strength, pitch) {
      if (!context || !master || context.state === 'closed') return;
      const start = context.currentTime + delay;
      const osc = context.createOscillator();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, pitch * 0.62), start + 0.13);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(115, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11 + strength * 0.20, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + 0.21);
      osc.onended = function () {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
    }

    function schedule() {
      if (!running || !enabled || !context || context.state === 'closed') return;
      const bpm = 68 + intensity * 60;
      const interval = 60000 / bpm;
      const strength = 0.2 + intensity * 0.8;
      thump(0, strength, 58 + intensity * 10);
      thump(0.14, strength * 0.72, 46 + intensity * 7);
      beatIndex++;
      timer = root.setTimeout(schedule, interval);
    }

    function start() {
      if (!enabled || running) return;
      const ctx = ensureContext();
      if (!ctx) return;
      running = true;
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.58, ctx.currentTime, 0.08);
      schedule();
    }

    function stop() {
      running = false;
      if (timer !== null) root.clearTimeout(timer);
      timer = null;
      if (context && master && context.state !== 'closed') {
        master.gain.cancelScheduledValues(context.currentTime);
        master.gain.setTargetAtTime(0.0001, context.currentTime, 0.025);
      }
    }

    function setIntensity(value) {
      intensity = Math.max(0, Math.min(1, Number(value) || 0));
    }

    function setEnabled(value) {
      enabled = !!value;
      if (!enabled) stop();
    }

    function dispose() {
      stop();
      const ctx = context;
      context = null;
      master = null;
      if (ctx && ctx.state !== 'closed') ctx.close().catch(function () {});
    }

    return Object.freeze({
      start,
      stop,
      setIntensity,
      setEnabled,
      dispose,
      isEnabled: function () { return enabled; },
      isRunning: function () { return running; }
    });
  }

  root.ChibieonHeartbeatAudio = Object.freeze({ create: createHeartbeatAudio });
})(window);
