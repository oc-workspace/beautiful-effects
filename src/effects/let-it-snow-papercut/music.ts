import { useEffect, useRef, useState } from "react";

// An original winter-night waltz, synthesised live with Web Audio: music box, soft pad,
// sleigh bells and wind. No audio files are loaded.

const BPM = 76;
const BEAT = 60 / BPM;
const BAR = BEAT * 3;
const LOOKAHEAD = 1.5; // seconds; survives background-tab timer throttling

interface Bar {
  bass: number;
  chord: number[];
  /** [beat, midi note] */
  melody: Array<[number, number]>;
}

const D2 = 38;
const E2 = 40;
const FS2 = 42;
const G2 = 43;
const A2 = 45;
const B2 = 47;

const SCORE: Bar[] = [
  { bass: G2, chord: [59, 62, 66], melody: [[0, 78], [2, 74]] },
  { bass: FS2, chord: [57, 62, 66], melody: [[0, 69], [1, 74], [2, 76]] },
  { bass: E2, chord: [59, 62, 67], melody: [[0, 79], [1.5, 78], [2, 74]] },
  { bass: A2, chord: [57, 61, 64], melody: [[0, 76]] },
  { bass: G2, chord: [59, 62, 66], melody: [[0, 71], [1, 74], [2, 78]] },
  { bass: FS2, chord: [57, 61, 64], melody: [[0, 81], [2, 76]] },
  { bass: E2, chord: [59, 62, 67], melody: [[0, 79], [1, 78], [1.5, 76], [2, 71]] },
  { bass: A2, chord: [57, 62, 64], melody: [[0, 74], [2, 73]] },
  { bass: B2, chord: [57, 62, 66], melody: [[0, 78], [1, 81], [2, 83]] },
  { bass: G2, chord: [59, 62, 66], melody: [[0, 86], [2, 83]] },
  { bass: D2, chord: [57, 62, 66], melody: [[0, 81], [1.5, 78], [2, 76]] },
  { bass: A2, chord: [57, 61, 64], melody: [[0, 76], [1, 73]] },
  { bass: B2, chord: [57, 62, 66], melody: [[0, 74], [1, 78], [2, 81]] },
  { bass: E2, chord: [59, 62, 66], melody: [[0, 83], [1.5, 79], [2, 78]] },
  { bass: A2, chord: [59, 62, 67], melody: [[0, 76], [1, 78], [2, 73]] },
  { bass: D2, chord: [57, 62, 66], melody: [[0, 74]] },
];

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function roomImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return buffer;
}

/** Builds the instruments on any audio context, live or offline. */
export function createWinterScore(ctx: BaseAudioContext) {
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  master.connect(limiter).connect(ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = roomImpulse(ctx, 3.2);
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  reverb.connect(wet).connect(master);

  const music = ctx.createGain();
  music.gain.value = 1.6;
  music.connect(master);
  music.connect(reverb);

  const noise = noiseBuffer(ctx, 4);

  // Wind: filtered noise whose pitch and level drift on two slow, unrelated cycles.
  const wind = ctx.createBufferSource();
  wind.buffer = noise;
  wind.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = "bandpass";
  windFilter.frequency.value = 420;
  windFilter.Q.value = 1.4;
  const windGain = ctx.createGain();
  windGain.gain.value = 0.05;
  const swell = ctx.createGain();
  swell.gain.value = 0.7;
  for (const [rate, amount, target] of [
    [0.07, 190, windFilter.frequency],
    [0.113, 0.3, swell.gain],
  ] as Array<[number, number, AudioParam]>) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const depth = ctx.createGain();
    depth.gain.value = amount;
    lfo.connect(depth).connect(target);
    lfo.start();
  }
  wind.connect(windFilter).connect(swell).connect(windGain).connect(master);
  wind.start();

  const tone = (type: OscillatorType, hz: number, at: number, attack: number, length: number, level: number) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = hz;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(env).connect(music);
    osc.start(at);
    osc.stop(at + length + 0.05);
  };

  const musicBox = (midi: number, at: number, level: number) => {
    const hz = freq(midi);
    tone("sine", hz, at, 0.004, 2.4, level);
    tone("sine", hz * 3, at, 0.002, 0.7, level * 0.22);
    tone("sine", hz * 6.2, at, 0.001, 0.18, level * 0.1);
  };

  const pad = (midi: number, at: number) => {
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.022, at + BAR * 0.45);
    env.gain.linearRampToValueAtTime(0, at + BAR * 1.35);
    const soften = ctx.createBiquadFilter();
    soften.type = "lowpass";
    soften.frequency.value = 900;
    soften.connect(env).connect(music);
    for (const cents of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = freq(midi);
      osc.detune.value = cents;
      osc.connect(soften);
      osc.start(at);
      osc.stop(at + BAR * 1.4);
    }
  };

  const sleighBell = (at: number, level: number) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 7600;
    filter.Q.value = 5;
    const env = ctx.createGain();
    env.gain.setValueAtTime(level, at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    src.connect(filter).connect(env).connect(music);
    src.start(at, Math.random() * 3, 0.2);
    for (const hz of [4180, 5230]) tone("sine", hz, at, 0.001, 0.22, level * 0.12);
  };

  const scheduleBar = (index: number, at: number) => {
    const bar = SCORE[index % SCORE.length];
    const pass = Math.floor(index / SCORE.length);
    // Every third pass the melody rests for eight bars so the loop can breathe.
    const resting = pass % 3 === 2 && index % SCORE.length < 8;

    tone("sine", freq(bar.bass), at, 0.03, BAR * 1.1, 0.13);
    for (const note of bar.chord) pad(note, at);
    [0, 1, 2, 1, 2, 1].forEach((n, i) => {
      if (i > 0 && Math.random() < 0.2) return;
      musicBox(bar.chord[n], at + i * BEAT * 0.5 + Math.random() * 0.012, 0.03);
    });
    if (!resting) {
      for (const [beat, note] of bar.melody) {
        musicBox(note, at + beat * BEAT + Math.random() * 0.015, beat === 0 ? 0.12 : 0.1);
      }
    }
    if (pass > 0 || index >= 4) {
      for (const beat of [0, 1, 1.5, 2]) sleighBell(at + beat * BEAT, beat === 0 ? 0.05 : 0.028);
    }
  };

  return {
    master,
    scheduleBar,
    setWind: (strength: number, at: number) => {
      windGain.gain.setTargetAtTime(0.035 + Math.min(1, Math.abs(strength) / 30) * 0.16, at, 0.6);
    },
  };
}

class WinterMusicPlayer {
  private ctx = new AudioContext();
  private score = createWinterScore(this.ctx);
  private nextBar = 0;
  private nextTime = this.ctx.currentTime + 0.6;
  private timer = window.setInterval(() => this.pump(), 250);

  constructor() {
    this.score.master.gain.setValueAtTime(0, this.ctx.currentTime);
    this.score.master.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 1.2);
    this.pump();
  }

  private pump() {
    while (this.nextTime < this.ctx.currentTime + LOOKAHEAD) {
      this.score.scheduleBar(this.nextBar++, this.nextTime);
      this.nextTime += BAR;
    }
  }

  setWind(strength: number) {
    this.score.setWind(strength, this.ctx.currentTime);
  }

  setPaused(paused: boolean) {
    void (paused ? this.ctx.suspend() : this.ctx.resume());
  }

  close() {
    window.clearInterval(this.timer);
    const { ctx, score } = this;
    if (ctx.state !== "running") {
      void ctx.close();
      return;
    }
    score.master.gain.cancelScheduledValues(ctx.currentTime);
    score.master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    window.setTimeout(() => void ctx.close(), 600);
  }
}

/** Music switch for a snow scene. Silent until toggled, as browsers require a click first. */
export function useWinterMusic(paused: boolean, wind: number) {
  const [musicOn, setMusicOn] = useState(false);
  const playerRef = useRef<WinterMusicPlayer | null>(null);

  useEffect(() => {
    if (!musicOn) return;
    const player = new WinterMusicPlayer();
    playerRef.current = player;
    return () => {
      playerRef.current = null;
      player.close();
    };
  }, [musicOn]);

  useEffect(() => playerRef.current?.setPaused(paused), [musicOn, paused]);
  useEffect(() => playerRef.current?.setWind(wind), [musicOn, wind]);

  return { musicOn, toggleMusic: () => setMusicOn((on) => !on) };
}
