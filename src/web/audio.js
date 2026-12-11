(() => {
  'use strict';

  const MIN_GAIN = 0.0001;
  const CHORDS = {
    home: [[43, 55, 59, 62, 69], [40, 52, 55, 59, 66], [48, 55, 59, 64, 67], [45, 52, 57, 60, 64]],
    wood: [[50, 57, 62, 66, 69], [47, 54, 62, 66, 69], [43, 50, 59, 62, 66], [45, 52, 59, 62, 64]],
    color: [[48, 55, 60, 64, 67], [45, 52, 60, 64, 71], [41, 53, 57, 64, 67], [43, 50, 57, 60, 65]],
    word: [[50, 57, 60, 64, 69], [46, 53, 57, 62, 65], [53, 57, 60, 64, 72], [48, 55, 58, 62, 67]],
    maze: [[48, 55, 60, 64, 67], [45, 52, 57, 60, 67], [41, 53, 57, 60, 64], [43, 50, 59, 62, 67]]
  };
  const beatSeconds = { home: 0.91, wood: 0.84, color: 0.87, word: 1.05, maze: 0.79 };
  const hz = (note) => 440 * Math.pow(2, (note - 69) / 12);

  function create(initialSettings = {}) {
    let settings = readSettings(initialSettings);
    let active = true;
    let scene = 'home';
    let context;
    let output;
    let ambience;
    let effects;
    let noiseSample;
    let track;
    let timer;
    let suspendTimer;
    let resumePending;
    let unavailable = false;
    let seed = 24098017;
    const lastPlayed = new Map();

    function readSettings(value = {}) {
      return { ambience: value.ambience !== false, effects: value.effects !== false };
    }

    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function fade(param, value, duration = 0.05) {
      const start = context.currentTime;
      if (typeof param.cancelAndHoldAtTime === 'function') {
        param.cancelAndHoldAtTime(start);
      } else {
        const current = param.value;
        param.cancelScheduledValues(start);
        param.setValueAtTime(current, start);
      }
      param.linearRampToValueAtTime(value, start + duration);
    }

    function outputNode(target, start, duration, gain, attack, decay, pan) {
      const envelope = context.createGain();
      const end = start + duration;
      const peak = start + Math.min(attack, duration * 0.45);
      envelope.gain.setValueAtTime(MIN_GAIN, start);
      envelope.gain.linearRampToValueAtTime(gain, peak);
      if (decay > 0 && peak + decay < end) {
        envelope.gain.exponentialRampToValueAtTime(gain * 0.60, peak + decay);
      }
      envelope.gain.exponentialRampToValueAtTime(MIN_GAIN, end);
      if (typeof context.createStereoPanner !== 'function' || pan === 0) {
        envelope.connect(target);
        return { envelope, disconnect: () => envelope.disconnect() };
      }
      const stereo = context.createStereoPanner();
      stereo.pan.value = pan;
      envelope.connect(stereo).connect(target);
      return { envelope, disconnect: () => { envelope.disconnect(); stereo.disconnect(); } };
    }

    function tone(target, start, frequency, options = {}) {
      const { length = 0.18, gain = 0.08, attack = 0.01, decay = 0, type = 'sine', to = frequency, pan = 0 } = options;
      const oscillator = context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (to !== frequency) oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
      const route = outputNode(target, start, length, gain, attack, decay, pan);
      oscillator.connect(route.envelope);
      oscillator.onended = () => { oscillator.disconnect(); route.disconnect(); };
      oscillator.start(start);
      oscillator.stop(start + length + 0.005);
    }

    function noise(target, start, options) {
      const { length, gain, from, to = from, q = 0.85, attack = 0.016, decay = 0, pan = 0 } = options;
      const source = context.createBufferSource();
      source.buffer = noiseSample;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.setValueAtTime(from, start);
      if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, start + length);
      const route = outputNode(target, start, length, gain, attack, decay, pan);
      source.connect(filter).connect(route.envelope);
      source.onended = () => { source.disconnect(); filter.disconnect(); route.disconnect(); };
      source.start(start, random() * 0.38);
      source.stop(start + length + 0.005);
    }

    function bell(target, start, frequency, gain, pan = 0, soft = false) {
      tone(target, start, frequency, { length: soft ? 1.24 : 0.28, gain, attack: soft ? 0.027 : 0.004, pan });
      tone(target, start, frequency * 2.007, { length: soft ? 0.68 : 0.13, gain: gain * 0.21, attack: 0.007, pan });
      tone(target, start, frequency * 3.18, { length: soft ? 0.33 : 0.072, gain: gain * 0.10, attack: 0.004, pan });
    }

    function mallet(target, start, frequency, gain, pan = 0, soft = false) {
      tone(target, start, frequency, { length: soft ? 0.94 : 0.12, gain, attack: 0.006, pan });
      tone(target, start, frequency * 2.99, { length: soft ? 0.14 : 0.062, gain: gain * 0.20, attack: 0.004, pan });
      noise(target, start, { length: 0.044, gain: gain * 0.32, from: 980, to: 410, q: 1.3, attack: 0.003, pan });
    }

    function waterDrop(target, start, gain, pan) {
      tone(target, start, 604, { length: 0.089, gain, attack: 0.006, to: 314, pan });
      tone(target, start + 0.028, 456, { length: 0.072, gain: gain * 0.43, attack: 0.005, to: 226, pan });
    }

    function texture(entry, time, chord, beat) {
      const { kind, output: target } = entry;
      if (beat === 0) {
        for (const [index, note] of chord.slice(1, 4).entries()) {
          tone(target, time + index * 0.035, hz(note), {
            length: beatSeconds[kind] * 7.8,
            gain: kind === 'color' ? 0.031 : 0.024,
            attack: 0.79,
            decay: 1.6,
            type: index === 0 && kind !== 'wood' ? 'triangle' : 'sine',
            pan: (index - 1) * 0.36
          });
        }
      }
      if (beat === 0 || beat === 5) {
        tone(target, time, hz(chord[beat === 0 ? 0 : 1]), {
          length: beat === 0 ? 2.45 : 1.48, gain: kind === 'wood' ? 0.072 : 0.055, attack: 0.045, decay: 0.39
        });
      }
      const melody = [null, 2, null, 4, 3, null, 4, null];
      const noteIndex = melody[beat];
      if (noteIndex !== null && !(kind === 'home' && beat === 4)) {
        const instrument = kind === 'wood' || kind === 'maze' ? mallet : bell;
        const octave = kind === 'color' && (beat === 3 || beat === 6) ? 12 : 0;
        instrument(target, time + (beat === 3 ? 0.15 : 0), hz(chord[noteIndex] + octave), kind === 'home' ? 0.055 : 0.071,
          beat === 3 || beat === 6 ? 0.29 : -0.24, true);
      }
      if (kind === 'wood' && (beat === 2 || beat === 7)) {
        noise(target, time + 0.09, { length: 0.21, gain: 0.025, from: 450, to: 250, q: 1.2, attack: 0.040, pan: -0.34 });
      } else if (kind === 'color' && beat === 7 && entry.step % 16 === 7) {
        waterDrop(target, time + 0.17, 0.022, 0.40);
      } else if (kind === 'maze' && beat === 7) {
        noise(target, time + 0.09, { length: 0.60, gain: 0.041, from: 1320, to: 840, attack: 0.15, pan: 0.26 });
      }
    }

    function schedule() {
      if (!track || context.state !== 'running') return;
      const horizon = context.currentTime + 0.20;
      if (track.next < context.currentTime - 0.19) track.next = context.currentTime + 0.025;
      while (track.next < horizon) {
        const chords = CHORDS[track.kind];
        const chord = chords[Math.floor(track.step / 8) % chords.length];
        texture(track, track.next, chord, track.step % 8);
        track.step += 1;
        track.next += beatSeconds[track.kind];
      }
    }

    function stopTrack() {
      clearInterval(timer);
      timer = undefined;
      if (!track) return;
      const closing = track.output;
      track = undefined;
      fade(closing.gain, 0, 0.42);
      setTimeout(() => closing.disconnect(), 480);
    }

    function syncTrack() {
      if (!context) return;
      const muted = !settings.ambience || !active || context.state !== 'running';
      if (muted || track?.kind !== scene) stopTrack();
      if (muted || track) return;
      const output = context.createGain();
      output.gain.value = 0;
      output.connect(ambience);
      fade(output.gain, 1, 0.65);
      track = { kind: scene, step: 0, next: context.currentTime + 0.047, output };
      schedule();
      timer = setInterval(schedule, 125);
    }

    function createContext() {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (typeof Audio !== 'function') return;
      context = new Audio({ latencyHint: 'interactive' });
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -11;
      limiter.knee.value = 12;
      limiter.ratio.value = 4;
      limiter.attack.value = 0.006;
      limiter.release.value = 0.22;
      output = context.createGain();
      output.gain.value = 0.80;
      output.connect(limiter).connect(context.destination);
      ambience = context.createGain();
      ambience.gain.value = 0.45;
      ambience.connect(output);
      effects = context.createGain();
      effects.gain.value = settings.effects ? 0.88 : 0;
      effects.connect(output);
      noiseSample = context.createBuffer(1, Math.ceil(context.sampleRate * 1.6), context.sampleRate);
      const samples = noiseSample.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) samples[i] = random() * 2 - 1;
      context.onstatechange = syncTrack;
    }

    function unlock() {
      if (!active || unavailable || (!settings.ambience && !settings.effects)) return;
      try {
        if (!context) createContext();
        if (!context) { unavailable = true; return; }
        if (context.state === 'running') {
          syncTrack();
        } else if (!resumePending) {
          resumePending = context.resume();
          resumePending.then(syncTrack).catch(() => {}).finally(() => { resumePending = undefined; });
        }
      } catch {
        unavailable = true;
      }
    }

    function setScene(next) {
      scene = Object.prototype.hasOwnProperty.call(CHORDS, next) ? next : 'home';
      syncTrack();
    }

    function setSettings(next) {
      settings = readSettings(next);
      if (context) fade(effects.gain, settings.effects ? 0.88 : 0);
      syncTrack();
      clearTimeout(suspendTimer);
      if (settings.ambience || settings.effects) unlock();
      else if (context) deferSuspend(480);
    }

    function deferSuspend(delay) {
      suspendTimer = setTimeout(() => {
        if ((!active || (!settings.ambience && !settings.effects)) && context.state === 'running') {
          context.suspend().catch(() => {});
        }
      }, delay);
    }

    function setActive(next) {
      if (active === Boolean(next)) return;
      active = Boolean(next);
      clearTimeout(suspendTimer);
      if (!context) return;
      fade(output.gain, active ? 0.8 : 0, active ? 0.12 : 0.07);
      if (active) unlock();
      syncTrack();
      if (!active) deferSuspend(100);
    }

    function choiceTone(time, strength = 1) {
      if (scene === 'wood') {
        mallet(effects, time, 365, 0.12 * strength, -0.10);
        bell(effects, time + 0.008, 1550, 0.030 * strength, 0.07);
      } else if (scene === 'color') {
        bell(effects, time, 830, 0.105 * strength, 0.12);
      } else if (scene === 'word' || scene === 'maze') {
        mallet(effects, time, scene === 'word' ? 440 : 310, 0.10 * strength, -0.07);
      } else {
        bell(effects, time, 560, 0.086 * strength);
      }
    }

    function screw(time, gain) {
      for (let i = 0; i < 3; i += 1) {
        noise(effects, time + i * 0.041, { length: 0.052, gain: gain * (0.98 - i * 0.15), from: 1810 - i * 160, to: 680, q: 1.1, attack: 0.005 });
      }
      mallet(effects, time + 0.105, 260, gain * 0.80, 0.11);
    }

    function swing(time) {
      screw(time, 0.12);
      noise(effects, time + 0.11, { length: 0.21, gain: 0.075, from: 740, to: 360, q: 2.0, attack: 0.048, pan: -0.2 });
      mallet(effects, time + 0.246, 230, 0.087, 0.14);
    }

    function drop(time, removed) {
      screw(time, 0.125);
      const heavy = Number(removed) > 1 ? 1.2 : 1;
      noise(effects, time + 0.14, { length: 0.15, gain: 0.25 * heavy, from: 300, to: 139, q: 1.05, attack: 0.006 });
      mallet(effects, time + 0.15, 142, 0.16 * heavy, -0.12);
      mallet(effects, time + 0.228, 212, 0.049 * heavy, 0.17);
    }

    function threadFoley(time, duration, extracting) {
      const length = Math.min(0.35, Math.max(0.08, (Number(duration) || 230) / 1000));
      const strokes = length < 0.15 ? 2 : 4;
      const pitch = extracting ? 1750 : 1400;
      for (let turn = 0; turn < strokes; turn += 1) {
        const progress = turn / strokes;
        noise(effects, time + length * progress, {
          length: Math.min(0.057, length / strokes), gain: 0.12 - progress * 0.032,
          from: pitch + 230 * progress, to: 790, q: 1.35, attack: 0.004
        });
      }
    }

    function woodImpact(time, strength, belowBoard = false) {
      const weight = 0.18 + 0.82 * Math.min(1, Math.max(0, strength)) ** 0.82;
      noise(effects, time, {
        length: 0.11, gain: 0.18 * weight, from: belowBoard ? 285 : 480,
        to: belowBoard ? 115 : 185, q: 1.15, attack: 0.004
      });
      mallet(effects, time + 0.008, belowBoard ? 143 : 217, 0.145 * weight, -0.1);
    }

    function sortedTone(time) {
      bell(effects, time, hz(76), 0.10, -0.17);
      bell(effects, time + 0.082, hz(79), 0.085, 0.17);
    }

    function wordFound(time, units) {
      const pitch = Number(units) >= 7 ? 74 : 69;
      mallet(effects, time, hz(pitch), 0.106, -0.16);
      bell(effects, time + 0.055, hz(pitch + 7), 0.087, 0.16);
    }

    function goatStep(time) {
      const pan = random() * 0.24 - 0.12;
      const pitch = 238 + random() * 42;
      mallet(effects, time, pitch, 0.055, pan);
      noise(effects, time + 0.01, { length: 0.079, gain: 0.058, from: 1280, to: 640, attack: 0.004, pan });
    }

    function animalHome(time, animal) {
      const notes = {
        goat: [392, 493, 522, 440],
        dog: [262, 185, 330, 220],
        rabbit: [494, 660, 660, 784],
        cat: [350, 523, 550, 392]
      }[animal] ?? [392, 493, 522, 440];
      tone(effects, time, notes[0], { to: notes[1], length: 0.129, attack: 0.025, gain: 0.060, type: 'triangle' });
      tone(effects, time + 0.096, notes[2], { to: notes[3], length: 0.175, attack: 0.028, gain: 0.067, type: 'triangle' });
    }

    function pour(time, units, sorted, duration) {
      const defaultLength = 0.26 + Math.max(1, Math.min(Number(units) || 1, 4)) * 0.032;
      const length = Math.max(0.13, Math.min(1.05, Number(duration) / 1000 || defaultLength));
      bell(effects, time, 655, 0.045, -0.12);
      noise(effects, time + 0.028, { length, gain: 0.19, from: 850, to: 1590, q: 0.88, attack: 0.068, decay: 0.130 });
      noise(effects, time + 0.064, { length: length * 0.75, gain: 0.09, from: 2350, to: 1450, q: 1.09, attack: 0.049, pan: 0.2 });
      waterDrop(effects, time + length - 0.014, 0.068, 0.16);
      if (sorted) sortedTone(time + length + 0.08);
    }

    function win(time) {
      const notes = {
        wood: [62, 66, 69, 74],
        word: [57, 62, 65, 69],
        maze: [60, 67, 72, 76]
      }[scene] ?? [60, 64, 67, 74];
      const instrument = scene === 'wood' || scene === 'maze' ? mallet : bell;
      notes.forEach((note, index) => {
        instrument(effects, time + index * 0.122, hz(note), index === 3 ? 0.155 : 0.125, (index - 1.5) * 0.15, true);
      });
      tone(effects, time + 0.35, hz(notes[0] - 12), { length: 0.83, gain: 0.090, attack: 0.035 });
    }

    function play(cue, detail = {}) {
      if (!active || !settings.effects) return;
      unlock();
      if (!context || unavailable) return;
      const time = context.currentTime + 0.015;
      if (time - (lastPlayed.get(cue) ?? -1) < 0.034) return;
      lastPlayed.set(cue, time);
      switch (cue) {
        case 'tap': choiceTone(time, 0.65); break;
        case 'select': choiceTone(time); break;
        case 'deselect': choiceTone(time, 0.46); break;
        case 'move': screw(time, 0.16); break;
        case 'swing': swing(time); break;
        case 'drop': drop(time, detail.removed); break;
        case 'unthread': threadFoley(time, detail.duration, true); break;
        case 'screw-contact': threadFoley(time, detail.duration, false); break;
        case 'screw-seat': bell(effects, time, 1325, 0.055); break;
        case 'wood-swing':
          noise(effects, time, { length: 0.19, gain: 0.075, from: 610, to: 365, q: 1.4, attack: 0.033 });
          break;
        case 'wood-impact': woodImpact(time, Number.isFinite(detail.strength) ? detail.strength : 0.56); break;
        case 'wood-screw-impact': {
          const strength = Math.min(1, Math.max(0, Number.isFinite(detail.strength) ? detail.strength : 0.56));
          woodImpact(time, strength);
          tone(effects, time, 1760, { type: 'triangle', length: 0.044, attack: 0.002, gain: 0.037 + strength * 0.047, to: 1320 });
          break;
        }
        case 'wood-exit': woodImpact(time + 0.028, Number(detail.removed) > 1 ? 0.8 : 0.62, true); break;
        case 'pour': pour(time, detail.units, detail.sorted, detail.duration); break;
        case 'sort': sortedTone(time); break;
        case 'word-start': mallet(effects, time, 415, 0.092, -0.09); break;
        case 'word-found': wordFound(time, detail.units); break;
        case 'goat-step': goatStep(time); break;
        case 'goat-bump':
          noise(effects, time, { length: 0.13, gain: 0.092, from: 1600, to: 470, attack: 0.011 });
          break;
        case 'goat-key':
          bell(effects, time, hz(81), 0.088, -0.12);
          bell(effects, time + 0.07, hz(86), 0.067, 0.12);
          break;
        case 'goat-gate':
          mallet(effects, time, 262, 0.10);
          mallet(effects, time + 0.06, 392, 0.073);
          break;
        case 'goat-home': animalHome(time, detail.animal); break;
        case 'invalid':
        case 'error':
          tone(effects, time, 225, { length: 0.15, gain: 0.065, attack: 0.014, to: 148, type: 'triangle' });
          break;
        case 'undo':
          bell(effects, time, 483, 0.076, 0.14);
          bell(effects, time + 0.068, 374, 0.079, -0.13);
          break;
        case 'restart':
          choiceTone(time, 0.5);
          bell(effects, time + 0.086, 588, 0.097, 0.12);
          break;
        case 'hint':
          bell(effects, time, 659, 0.104, -0.14);
          bell(effects, time + 0.098, 880, 0.087, 0.14);
          break;
        case 'win': win(time); break;
      }
    }

    return { unlock, setScene, setSettings, play, setActive };
  }

  globalThis.PuzzleAudio = { create };
})();
