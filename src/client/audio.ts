// Festive audio for Holiday Kingdoms.
// A looping Jingle Bells tune and a set of short Christmas jingles, all
// synthesised in the browser with the Web Audio API. Nothing is downloaded, so
// it stays light, works offline and ships no audio assets.
//
// Browsers block sound until the first user gesture, so the engine stays asleep
// until unlock() is called (the app calls it on the first tap or key press).
import { useSyncExternalStore } from 'react';

type Note = string; // "C4", "F#5", or "R" for a rest
type Step = [Note, number]; // note and duration in beats

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function freqOf(name: Note): number {
  const m = /^([A-G])(#|b)?(-?\d+)$/.exec(name);
  if (!m) return 0;
  const accidental = m[2] ?? '';
  let semi = SEMITONES[m[1]];
  if (accidental === '#') semi += 1;
  if (accidental === 'b') semi -= 1;
  const midi = (Number(m[3]) + 1) * 12 + semi;
  return 440 * 2 ** ((midi - 69) / 12);
}

// Festive Winter Kingdom Medley: Deck the Halls + We Wish You a Merry Christmas (public domain).
// Bright celesta chime melody backed by real metallic jingling sleigh bells and warm bass.
const JINGLE_BELLS: Step[] = [
  // Deck the Halls (phrase A)
  ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1],
  ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
  ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5],
  ['C5', 1], ['B4', 1], ['C5', 2],
  // Deck the Halls (phrase B — upbeat lift)
  ['D5', 1.5], ['E5', 0.5], ['F5', 1], ['D5', 1],
  ['E5', 1.5], ['F5', 0.5], ['G5', 1], ['D5', 1],
  ['E5', 0.5], ['F5', 0.5], ['G5', 1], ['A5', 0.5], ['B5', 0.5], ['C6', 1],
  ['B5', 1], ['A5', 1], ['G5', 2],
  // We Wish You a Merry Christmas (bright chorus)
  ['G4', 1], ['C5', 1], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5],
  ['A4', 1], ['A4', 1], ['A4', 1],
  ['D5', 1], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5],
  ['B4', 1], ['G4', 1], ['G4', 1],
  ['E5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5],
  ['C5', 1], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
  ['A4', 1], ['D5', 1], ['B4', 1], ['C5', 3],
];
const JINGLE_BELLS_BPM = 132;

export type SfxName = 'gift' | 'coin' | 'buy' | 'win' | 'lose' | 'join' | 'round' | 'click' | 'error' | 'horn' | 'fanfare' | 'build';

// Village ambience zones. The camera's look point picks the zone, and the
// camera distance sets how close, and how clear, it sounds.
export type AmbienceZone = 'plaza' | 'market' | 'bakery' | 'water' | 'edge';

// Short one-shot jingles, played on top of the looping tune.
const SFX: Record<SfxName, Step[]> = {
  gift: [['C5', 1], ['E5', 1], ['G5', 1], ['C6', 2]],
  coin: [['E5', 0.5], ['B5', 0.6]],
  buy: [['G4', 1], ['C5', 1], ['E5', 1.6]],
  win: [['C5', 1], ['E5', 1], ['G5', 1], ['C6', 2.5]],
  lose: [['E5', 1], ['C5', 1], ['A4', 1.6]],
  join: [['G5', 0.5], ['C6', 0.9]],
  round: [['C5', 0.5], ['E5', 0.5], ['G5', 1]],
  click: [['A5', 0.4]],
  error: [['D4', 1], ['D4', 1]],
  // Duel challenge call.
  horn: [['C4', 1], ['G4', 1], ['C5', 1.6]],
  // Crowning fanfare: a rising arpeggio with a held top note.
  fanfare: [['C5', 1], ['E5', 1], ['G5', 1], ['C6', 2.5], ['G5', 1], ['C6', 3]],
  // Build sound: three low hammer thuds, then a rising chime.
  build: [['G3', 0.5], ['G3', 0.5], ['G3', 0.5], ['C5', 1], ['E5', 1], ['G5', 1.6]],
};
const SFX_BPM = 240;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private murmurGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private bustleGain: GainNode | null = null;
  private ambStarted = false;
  private noise: AudioBuffer | null = null;
  private ambNoise: AudioBuffer | null = null;
  private timer: number | null = null;
  private nextNoteTime = 0;
  private nextBeatTime = 0;
  private beatsElapsed = 0;
  private step = 0;
  private muted = false;
  private unlocked = false;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof localStorage !== 'undefined') {
      this.muted = localStorage.getItem('hk-muted') === '1';
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };

  private emit(): void {
    for (const l of this.listeners) l();
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    const master = ctx.createGain();
    const music = ctx.createGain();
    const sfx = ctx.createGain();
    const amb = ctx.createGain();
    music.gain.value = 0.5;
    sfx.gain.value = 0.9;
    amb.gain.value = 1;
    master.gain.value = this.muted ? 0 : 1;
    music.connect(master);
    sfx.connect(master);
    amb.connect(master);
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.musicGain = music;
    this.sfxGain = sfx;
    this.ambGain = amb;

    // White noise used for the sleigh bell shimmer under the tune.
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;
    return ctx;
  }

  // Called on the first user gesture. Resumes the context and starts the tune.
  unlock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    this.unlocked = true;
    if (ctx.state === 'suspended') void ctx.resume();
    if (!this.muted) {
      this.startMusic();
      this.startAmbience();
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try {
      localStorage.setItem('hk-muted', m ? '1' : '0');
    } catch {
      // Storage can be blocked; the toggle still works for this session.
    }
    if (m) {
      this.stopMusic();
      if (this.ctx && this.master) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    } else {
      const ctx = this.ensure();
      if (ctx && this.master) {
        this.master.gain.setValueAtTime(1, ctx.currentTime);
      }
      if (this.unlocked && ctx) {
        if (ctx.state === 'suspended') void ctx.resume();
        this.startMusic();
        this.startAmbience();
      }
    }
    this.emit();
  }

  private startMusic(): void {
    const ctx = this.ensure();
    if (!ctx || this.muted || this.timer !== null) return;
    if (ctx.state === 'suspended') void ctx.resume();
    this.nextNoteTime = ctx.currentTime + 0.1;
    this.nextBeatTime = this.nextNoteTime;
    this.beatsElapsed = 0;
    this.step = 0;
    this.timer = window.setInterval(this.tick, 25);
    this.tick();
  }

  private stopMusic(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  // Village ambience: looped filtered noise, all synthesised, nothing
  // downloaded. Wind is the base layer everywhere. Murmur is soft voices
  // near the plaza, bakery and market. Water is the icy cove and the
  // fountain trickle. Bustle is the bright market crowd. Every layer runs
  // through the master gain, so the mute toggle silences ambience along
  // with the music and sound effects.
  private startAmbience(): void {
    const ctx = this.ensure();
    if (!ctx || !this.ambGain || this.muted || this.ambStarted) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.ambNoise = buf;

    const layer = (
      type: BiquadFilterType,
      freq: number,
      q: number,
      base: number,
      lfoHz: number,
      lfoAmt: number,
    ): GainNode => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = base;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = lfoHz;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = lfoAmt;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.ambGain!);
      src.start();
      lfo.start();
      return g;
    };

    this.windGain = layer('lowpass', 320, 0.4, 0.045, 0.08, 0.018);
    this.murmurGain = layer('bandpass', 550, 0.9, 0, 0.11, 0.012);
    this.waterGain = layer('lowpass', 240, 0.4, 0, 0.06, 0.015);
    this.bustleGain = layer('bandpass', 1500, 0.6, 0, 0.13, 0.008);
    this.ambStarted = true;
  }

  // Called a few times a second from the village scene with the camera's
  // look point zone and how close the camera is (0 far, 1 right on top).
  // Gains ease toward their targets so the soundscape crossfades instead
  // of jumping.
  setAmbience(zone: AmbienceZone, closeness: number): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    if (!this.ambStarted) {
      if (this.unlocked) this.startAmbience();
      else return;
    }
    const c = Math.max(0, Math.min(1, closeness));
    const t = ctx.currentTime;
    const aim = (g: GainNode | null, v: number) => {
      if (g) g.gain.setTargetAtTime(v, t, 0.5);
    };
    const murmurByZone: Record<AmbienceZone, number> = {
      plaza: 0.05, market: 0.06, bakery: 0.045, water: 0.01, edge: 0,
    };
    const waterByZone: Record<AmbienceZone, number> = {
      plaza: 0.02, market: 0, bakery: 0, water: 0.07, edge: 0,
    };
    const bustleByZone: Record<AmbienceZone, number> = {
      plaza: 0.015, market: 0.05, bakery: 0, water: 0, edge: 0,
    };
    aim(this.windGain, 0.045 - 0.015 * c);
    aim(this.murmurGain, murmurByZone[zone] * c);
    aim(this.waterGain, waterByZone[zone] * c);
    aim(this.bustleGain, bustleByZone[zone] * c);
  }

  // Look-ahead scheduler: queue notes slightly before they are due so timing
  // stays steady even when the main thread is busy rendering the game.
  private tick = (): void => {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const spb = 60 / JINGLE_BELLS_BPM;
    const ahead = ctx.currentTime + 0.25;

    while (this.nextBeatTime < ahead) {
      // Rhythmic eighth-note sleigh bell jingle: accent on main beat, bright double-shake on offbeat.
      this.sleighTick(this.nextBeatTime, true);
      this.sleighTick(this.nextBeatTime + spb * 0.5, false);
      this.nextBeatTime += spb;
    }

    while (this.nextNoteTime < ahead) {
      const [note, durBeats] = JINGLE_BELLS[this.step];
      const dur = durBeats * spb;
      if (note !== 'R') {
        const f = freqOf(note);
        this.bell(f, this.nextNoteTime, dur * 1.15, 0.14);
        if (Math.floor(this.beatsElapsed + 0.001) % 2 === 0) {
          this.bass(f / 4, this.nextNoteTime, spb * 1.85);
        }
      }
      this.beatsElapsed += durBeats;
      this.nextNoteTime += dur;
      this.step = (this.step + 1) % JINGLE_BELLS.length;
    }
  };

  private bell(freq: number, t: number, dur: number, peak: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.25, dur));
    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2.01;
    o2.detune.value = 4;
    const g2 = ctx.createGain();
    g2.gain.value = 0.4;
    o2.connect(g2);
    g2.connect(g);
    o1.connect(g);
    g.connect(this.musicGain);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.15);
    o2.stop(t + dur + 0.15);
  }

  private bass(freq: number, t: number, dur: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.musicGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // Synthesised metallic sleigh bells: layered inharmonic bell partials + crisp shimmer shake.
  private sleighTick(t: number, accent: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const gainScale = accent ? 1.0 : 0.55;
    const partials = accent ? [2520, 3290, 4210, 5480] : [2780, 3640, 4820];

    for (const freq of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 40, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.018 * gainScale, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (accent ? 0.19 : 0.11));
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.22);
    }

    if (this.noise) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.04 * gainScale, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (accent ? 0.14 : 0.08));
      src.connect(hp);
      hp.connect(g);
      g.connect(this.musicGain);
      src.start(t);
      src.stop(t + 0.16);
    }
  }

  playSfx(name: SfxName): void {
    const ctx = this.ensure();
    if (!ctx || this.muted || !this.sfxGain) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const spb = 60 / SFX_BPM;
    let t = ctx.currentTime + 0.01;
    for (const [note, durBeats] of SFX[name]) {
      const dur = durBeats * spb;
      if (note !== 'R') this.chime(freqOf(note), t, dur);
      t += dur;
    }
  }

  private chime(freq: number, t: number, dur: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.18, dur * 1.4));
    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2.76;
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o2.connect(g2);
    g2.connect(g);
    o1.connect(g);
    g.connect(this.sfxGain);
    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.3);
    o2.stop(t + dur + 0.3);
  }
  playReindeer(): void {
    if (this.muted || !this.unlocked || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const t = this.ctx.currentTime;

    // Low nasal reindeer grunt/snort sweep
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(82, t + 0.28);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.38);

    // Gentle breathy snort puff
    if (this.noise) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(950, t);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t + 0.05);
      ng.gain.linearRampToValueAtTime(0.1, t + 0.09);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      src.start(t + 0.05);
      src.stop(t + 0.28);
    }

    // Soft sleigh bell jingle
    const bell = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(2200, t + 0.14);
    bg.gain.setValueAtTime(0.0001, t + 0.14);
    bg.gain.linearRampToValueAtTime(0.06, t + 0.16);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    bell.connect(bg);
    bg.connect(this.sfxGain);
    bell.start(t + 0.14);
    bell.stop(t + 0.48);
  }
}

const engine = new AudioEngine();

export function playSfx(name: SfxName): void {
  engine.playSfx(name);
}

export function playReindeerSound(): void {
  engine.playReindeer();
}

// Santa's laugh through speech synthesis, deep and slow. Deduped so a gift
// bag and a game start landing together only ho once.
let lastHo = 0;
export function hoHoHo(): void {
  if (engine.isMuted()) return;
  const now = Date.now();
  if (now - lastHo < 3000) return;
  lastHo = now;
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance('Ho ho ho!');
    u.pitch = 0.3;
    u.rate = 0.7;
    u.volume = 1;
    const voices = window.speechSynthesis.getVoices();
    const low = voices.find((v) => /male|daniel|david|fred|alex/i.test(v.name) && v.lang.startsWith('en'))
      || voices.find((v) => v.lang.startsWith('en'));
    if (low) u.voice = low;
    window.speechSynthesis.speak(u);
  } catch {
    // Speech synthesis is not available; the jingles still play.
  }
}

export function unlockAudio(): void {
  engine.unlock();
}

export function setVillageAmbience(zone: AmbienceZone, closeness: number): void {
  engine.setAmbience(zone, closeness);
}

export interface AudioControls {
  muted: boolean;
  toggleMute: () => void;
  setMuted: (m: boolean) => void;
}

export function useAudio(): AudioControls {
  const muted = useSyncExternalStore(engine.subscribe, () => engine.isMuted(), () => false);
  return {
    muted,
    toggleMute: () => engine.setMuted(!engine.isMuted()),
    setMuted: (m: boolean) => engine.setMuted(m),
  };
}
