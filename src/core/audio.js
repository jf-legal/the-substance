// src/core/audio.js — Moteur audio Web Audio complet pour The Substance :
// Bandes originales composées et riches par zone (Menu/Intro, 3 Ailes, Labo, Commandes, Combat, 3 Boss),
// ambiance spatialisée de proximité (vent des brèches, battement O2, présence boss, PNJ, coque),
// et foley tactile pâte à modeler / sci-fi (zéro dépendance externe, 100 % compatible headless).

import { CONFIG, GAME_STATES } from '../config.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Partitions 32 pas (croches / doubles-croches sur 4 mesures) pour des thèmes riches et mémorables !
const TRACKS = {
  menu: {
    bpm: 92,
    subdiv: 2, // 8th notes (croches)
    chords: [
      [50, 57, 60, 64], // Dm9
      [46, 53, 57, 60], // Bbmaj7
      [43, 50, 53, 57], // Gm9
      [45, 52, 57, 61], // A7
    ],
    bass: [
      38, 0, 38, 45, 38, 0, 41, 45,
      34, 0, 34, 41, 34, 0, 38, 41,
      31, 0, 31, 38, 31, 0, 34, 38,
      33, 0, 33, 40, 33, 40, 37, 40,
    ],
    arp: [
      62, 65, 69, 72, 74, 72, 69, 65,
      58, 62, 65, 69, 70, 69, 65, 62,
      55, 58, 62, 65, 67, 65, 62, 58,
      57, 61, 64, 69, 67, 64, 61, 57,
    ],
    lead: [
      74, 0, 0, 72, 69, 0, 65, 0,
      70, 0, 0, 69, 65, 0, 62, 0,
      67, 0, 69, 70, 74, 0, 72, 0,
      69, 0, 0, 67, 64, 0, 61, 0,
    ],
    padCutoff: 950,
    leadType: 'triangle',
    groove: 'cinematic',
  },

  command_cargo: {
    bpm: 108,
    subdiv: 2,
    chords: [
      [50, 53, 57, 62], // Dm
      [48, 52, 55, 60], // C
      [46, 50, 53, 58], // Bb
      [45, 49, 52, 57], // A
    ],
    bass: [
      38, 38, 0, 38, 41, 0, 45, 43,
      36, 36, 0, 36, 40, 0, 43, 40,
      34, 34, 0, 34, 38, 0, 41, 38,
      33, 33, 0, 33, 37, 0, 40, 37,
    ],
    arp: [
      62, 0, 69, 65, 62, 0, 69, 72,
      60, 0, 67, 64, 60, 0, 67, 71,
      58, 0, 65, 62, 58, 0, 65, 69,
      57, 0, 64, 61, 57, 61, 64, 69,
    ],
    lead: [
      74, 0, 0, 69, 72, 0, 69, 65,
      67, 0, 0, 64, 60, 0, 64, 0,
      70, 0, 69, 65, 62, 0, 65, 69,
      64, 0, 0, 61, 57, 0, 61, 64,
    ],
    padCutoff: 1050,
    leadType: 'triangle',
    groove: 'industrial',
  },

  medical_tech: {
    bpm: 112,
    subdiv: 2,
    chords: [
      [52, 55, 59, 64], // Em
      [53, 57, 60, 64], // Fmaj7 (Phrygian tension!)
      [48, 52, 55, 59], // Cmaj7
      [47, 51, 54, 59], // B7
    ],
    bass: [
      40, 0, 40, 47, 40, 40, 43, 41,
      41, 0, 41, 48, 41, 41, 45, 43,
      36, 0, 36, 43, 36, 36, 40, 38,
      35, 0, 35, 42, 35, 39, 42, 39,
    ],
    arp: [
      64, 67, 71, 64, 72, 71, 67, 64,
      65, 69, 72, 65, 76, 72, 69, 65,
      60, 64, 67, 71, 72, 67, 64, 60,
      59, 63, 66, 71, 69, 66, 63, 59,
    ],
    lead: [
      76, 0, 77, 0, 76, 0, 71, 0,
      72, 0, 76, 77, 72, 0, 69, 0,
      71, 0, 67, 64, 67, 0, 71, 0,
      66, 0, 63, 0, 59, 0, 63, 66,
    ],
    padCutoff: 1180,
    leadType: 'sine',
    groove: 'tech',
  },

  reactor_core: {
    bpm: 122,
    subdiv: 2,
    chords: [
      [48, 51, 55, 60], // Cm
      [44, 48, 51, 56], // Ab
      [41, 44, 48, 53], // Fm
      [43, 47, 50, 55], // G
    ],
    bass: [
      36, 36, 43, 36, 39, 36, 42, 36,
      32, 32, 39, 32, 36, 32, 39, 35,
      29, 29, 36, 29, 32, 29, 36, 32,
      31, 31, 38, 31, 35, 31, 38, 35,
    ],
    arp: [
      60, 63, 67, 60, 66, 67, 63, 60,
      56, 60, 63, 56, 67, 63, 60, 56,
      53, 56, 60, 53, 63, 60, 56, 53,
      55, 59, 62, 67, 65, 62, 59, 55,
    ],
    lead: [
      72, 0, 75, 0, 74, 72, 67, 0,
      68, 0, 72, 0, 75, 0, 72, 0,
      65, 0, 68, 72, 74, 0, 72, 68,
      67, 0, 71, 0, 74, 0, 71, 67,
    ],
    padCutoff: 1260,
    leadType: 'sawtooth',
    groove: 'heavy',
  },

  labo_sanctuary: {
    bpm: 88,
    subdiv: 2,
    chords: [
      [50, 54, 57, 64], // Dmaj9
      [47, 50, 54, 61], // Bm9
      [43, 47, 50, 57], // Gmaj9
      [45, 49, 52, 57], // A
    ],
    bass: [
      38, 0, 0, 45, 38, 0, 45, 0,
      35, 0, 0, 42, 35, 0, 42, 0,
      31, 0, 0, 38, 31, 0, 38, 0,
      33, 0, 0, 40, 33, 0, 40, 37,
    ],
    arp: [
      66, 69, 74, 76, 74, 69, 66, 62,
      62, 66, 71, 73, 71, 66, 62, 59,
      59, 62, 67, 69, 67, 62, 59, 55,
      61, 64, 69, 73, 76, 73, 69, 64,
    ],
    lead: [
      78, 0, 0, 76, 74, 0, 69, 0,
      71, 0, 0, 73, 74, 0, 66, 0,
      67, 0, 69, 71, 74, 0, 78, 0,
      76, 0, 0, 73, 69, 0, 0, 0,
    ],
    padCutoff: 1350,
    leadType: 'sine',
    groove: 'sanctuary',
  },

  command_bridge: {
    bpm: 118,
    subdiv: 2,
    chords: [
      [57, 60, 64, 69], // Am
      [53, 57, 60, 65], // F
      [48, 52, 55, 60], // C
      [52, 56, 59, 64], // E
    ],
    bass: [
      45, 45, 0, 45, 48, 0, 52, 48,
      41, 41, 0, 41, 45, 0, 48, 45,
      36, 36, 0, 36, 40, 0, 43, 40,
      40, 40, 0, 40, 44, 0, 47, 44,
    ],
    arp: [
      69, 72, 76, 72, 69, 72, 76, 81,
      65, 69, 72, 69, 65, 69, 72, 77,
      60, 64, 67, 64, 60, 64, 67, 72,
      64, 68, 71, 68, 64, 68, 71, 76,
    ],
    lead: [
      81, 0, 79, 76, 72, 0, 76, 0,
      77, 0, 76, 72, 69, 0, 72, 0,
      72, 0, 74, 76, 79, 0, 76, 0,
      76, 0, 74, 71, 68, 0, 71, 76,
    ],
    padCutoff: 1450,
    leadType: 'triangle',
    groove: 'industrial',
  },

  boss: {
    bpm: 136,
    subdiv: 2,
    chords: [
      [49, 52, 56, 61], // C#m
      [45, 49, 52, 57], // A
      [42, 45, 49, 54], // F#m
      [44, 48, 51, 56], // G#7
    ],
    bass: [
      37, 37, 44, 37, 40, 37, 43, 37,
      33, 33, 40, 33, 37, 33, 40, 37,
      30, 30, 37, 30, 33, 30, 37, 33,
      32, 32, 39, 32, 36, 32, 39, 36,
    ],
    arp: [
      61, 64, 68, 61, 67, 68, 64, 61,
      57, 61, 64, 57, 68, 64, 61, 57,
      54, 57, 61, 54, 64, 61, 57, 54,
      56, 60, 63, 68, 66, 63, 60, 56,
    ],
    lead: [
      73, 0, 76, 75, 73, 0, 68, 0,
      69, 0, 73, 76, 80, 0, 76, 0,
      73, 0, 76, 78, 76, 73, 69, 0,
      68, 0, 72, 75, 80, 0, 75, 72,
    ],
    padCutoff: 1550,
    leadType: 'sawtooth',
    groove: 'boss',
  },
};

export class AudioManager {
  constructor() {
    const cfg = CONFIG.audio ?? {};
    this.muted = !(cfg.enabled ?? true);
    this.masterVolume = cfg.masterVolume ?? 0.90;
    this.musicVolume = cfg.musicVolume ?? 0.78;
    this.ambienceVolume = cfg.ambienceVolume ?? 0.46;
    this.sfxVolume = cfg.sfxVolume ?? 0.86;

    this.ctx = null;
    this.masterGain = null;
    this.musicBus = null;
    this.musicFilter = null;
    this.ambienceBus = null;
    this.sfxBus = null;
    this.delaySend = null;

    this._whiteNoise = null;
    this._pinkNoise = null;
    this._ambienceNodes = null;

    // État du séquenceur musical adaptatif
    this._musicStep = 0;
    this._musicAccum = 0;
    this._combatBlend = 0;
    this._currentMood = 'menu';
    this._lastState = null;

    // Timers d'ambiance de proximité
    this._heartbeatTimer = 0;
    this._hullCreakTimer = 5.0;
    this._npcChirpTimer = 2.8;
    this._bossRumbleTimer = 0;
    this._labBubbleTimer = 0;
    this._footstepAlt = 0;
    this._unlocked = false;

    this._bindUnlockGesture();
  }

  _bindUnlockGesture() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      this._unlocked = true;
      const ctx = this._ensureContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      // Démarre la musique dès le premier clic/touche sans attendre la fin du premier temps !
      if (this._musicStep === 0 && this._musicAccum === 0) {
        this._musicAccum = 0.45;
      }
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('pointerdown', unlock, true);
        document.removeEventListener('keydown', unlock, true);
        document.removeEventListener('click', unlock, true);
      } else if (typeof window.removeEventListener === 'function') {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      }
    };

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('pointerdown', unlock, true);
      document.addEventListener('keydown', unlock, true);
      document.addEventListener('click', unlock, true);
    } else if (typeof window.addEventListener === 'function') {
      window.addEventListener('pointerdown', unlock);
      window.addEventListener('keydown', unlock);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : this.masterVolume, now, 0.04);
    }
    return this.muted;
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this._setupGraph(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _setupGraph(ctx) {
    const comp = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0.0001 : this.masterVolume, ctx.currentTime);

    if (comp) {
      comp.threshold.setValueAtTime(-14, ctx.currentTime);
      comp.knee.setValueAtTime(16, ctx.currentTime);
      comp.ratio.setValueAtTime(3.0, ctx.currentTime);
      comp.attack.setValueAtTime(0.01, ctx.currentTime);
      comp.release.setValueAtTime(0.18, ctx.currentTime);
      this.masterGain.connect(comp);
      comp.connect(ctx.destination);
    } else {
      this.masterGain.connect(ctx.destination);
    }

    // Bus Musique (chaud et bien présent !) + filtre passe-bas (s'assourdit en pause)
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.setValueAtTime(3800, ctx.currentTime);
    this.musicFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.setValueAtTime(this.musicVolume, ctx.currentTime);
    this.musicBus.connect(this.musicFilter);
    this.musicFilter.connect(this.masterGain);

    // Écho spatial stéréo (ambiance cinéma sci-fi profonde)
    if (ctx.createDelay) {
      const delay = ctx.createDelay(1.0);
      delay.delayTime.setValueAtTime(0.34, ctx.currentTime);
      const fb = ctx.createGain();
      fb.gain.setValueAtTime(0.32, ctx.currentTime);
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.setValueAtTime(1700, ctx.currentTime);
      this.delaySend = ctx.createGain();
      this.delaySend.gain.setValueAtTime(0.30, ctx.currentTime);

      this.delaySend.connect(delay);
      delay.connect(damp);
      damp.connect(fb);
      fb.connect(delay);
      damp.connect(this.musicFilter);
    }

    // Bus Ambiance continue
    this.ambienceBus = ctx.createGain();
    this.ambienceBus.gain.setValueAtTime(this.ambienceVolume, ctx.currentTime);
    this.ambienceBus.connect(this.masterGain);

    // Bus Effets sonores
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);
    this.sfxBus.connect(this.masterGain);

    this._createNoiseBuffers(ctx);
    this._initContinuousAmbience(ctx);
  }

  _createNoiseBuffers(ctx) {
    const length = Math.floor(ctx.sampleRate * 2.0);
    const white = ctx.createBuffer(1, length, ctx.sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this._whiteNoise = white;

    const pink = ctx.createBuffer(1, length, ctx.sampleRate);
    const pData = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const wn = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.96900 * b2 + wn * 0.1538520;
      b3 = 0.86650 * b3 + wn * 0.3104856;
      b4 = 0.55000 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362) * 0.11;
      b6 = wn * 0.115926;
    }
    this._pinkNoise = pink;
  }

  _initContinuousAmbience(ctx) {
    const now = ctx.currentTime;

    // 1. Bourdonnement sourd et chaleureux de la coque du vaisseau
    const hullOsc = ctx.createOscillator();
    const hullOsc2 = ctx.createOscillator();
    const hullFilter = ctx.createBiquadFilter();
    const hullGain = ctx.createGain();
    hullOsc.type = 'sine';
    hullOsc.frequency.setValueAtTime(54, now);
    hullOsc2.type = 'triangle';
    hullOsc2.frequency.setValueAtTime(81, now);
    hullFilter.type = 'lowpass';
    hullFilter.frequency.setValueAtTime(140, now);
    hullGain.gain.setValueAtTime(0.0001, now);
    hullOsc.connect(hullFilter);
    hullOsc2.connect(hullFilter);
    hullFilter.connect(hullGain);
    hullGain.connect(this.ambienceBus);
    hullOsc.start(now);
    hullOsc2.start(now);

    // 2. Vent / sifflement de dépressurisation des brèches (stéréo selon proximité)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this._pinkNoise;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(620, now);
    windFilter.Q.setValueAtTime(1.8, now);
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now);
    const windPanner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    if (windPanner) {
      windGain.connect(windPanner);
      windPanner.connect(this.ambienceBus);
    } else {
      windGain.connect(this.ambienceBus);
    }
    windSrc.start(now);

    this._ambienceNodes = {
      hullOsc,
      hullOsc2,
      hullGain,
      windFilter,
      windGain,
      windPanner,
    };
  }

  _computeSpatial(spatial) {
    if (!spatial || typeof spatial.x !== 'number' || typeof spatial.playerX !== 'number') {
      return { pan: spatial?.pan ?? 0, atten: spatial?.volume ?? 1.0 };
    }
    const dx = spatial.x - spatial.playerX;
    const dy = (spatial.y ?? 0) - (spatial.playerY ?? 0);
    const dist = Math.hypot(dx, dy);
    const maxDist = spatial.maxDist ?? 820;
    const atten = clamp(1 - (dist / maxDist) * 0.72, 0.22, 1.0) * (spatial.volume ?? 1.0);
    const pan = clamp(dx / 460, -0.82, 0.82);
    return { pan, atten };
  }

  _connectToBus(node, bus, pan = 0) {
    const ctx = this.ctx;
    if (pan !== 0 && ctx && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamp(pan, -0.9, 0.9), ctx.currentTime);
      node.connect(panner);
      panner.connect(bus);
    } else {
      node.connect(bus);
    }
  }

  playTone(
    freq = 320,
    duration = 0.08,
    type = 'triangle',
    volume = 0.06,
    endFreq = null,
    delay = 0,
    options = {},
  ) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const targetBus = options.bus === 'music'
      ? (this.musicBus ?? ctx.destination)
      : (options.bus === 'ambience' ? (this.ambienceBus ?? ctx.destination) : (this.sfxBus ?? ctx.destination));

    const jitter = options.pitchJitter ? (1 + (Math.random() - 0.5) * options.pitchJitter) : 1;
    const vol = Math.max(0.0008, volume * (options.atten ?? 1));
    const attack = Math.min(options.attack ?? 0.006, duration * 0.42);
    const sustainEnd = options.sustainRatio ? (now + duration * options.sustainRatio) : (now + attack);

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq * jitter), now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq * jitter), now + duration);
    }

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(vol, now + attack);
    if (options.sustainRatio && sustainEnd > now + attack) {
      gain.gain.setValueAtTime(vol * 0.85, sustainEnd);
    }
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    let tailNode = osc;
    if (options.filterFreq) {
      const flt = ctx.createBiquadFilter();
      flt.type = options.filterType ?? 'lowpass';
      flt.frequency.setValueAtTime(options.filterFreq, now);
      if (options.filterEndFreq) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(60, options.filterEndFreq), now + duration);
      }
      if (options.Q) flt.Q.setValueAtTime(options.Q, now);
      osc.connect(flt);
      tailNode = flt;
    }

    tailNode.connect(gain);
    this._connectToBus(gain, targetBus, options.pan ?? 0);
    if (options.sendDelay && this.delaySend) {
      gain.connect(this.delaySend);
    }

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  // Nappe analogique cinéma chaude (accord complet à 3-4 notes + léger désaccordage stéréo !)
  _playWarmPadChord(midiNotes, duration, volume = 0.095, cutoff = 1050) {
    midiNotes.forEach((m, idx) => {
      const hz = midiToHz(m);
      const pan = idx % 2 === 0 ? -0.35 : 0.35;
      this.playTone(hz, duration, 'sawtooth', volume * 0.65, null, 0, {
        bus: 'music',
        attack: Math.min(0.45, duration * 0.25),
        sustainRatio: 0.72,
        filterFreq: cutoff,
        filterEndFreq: cutoff * 0.65,
        pan,
        sendDelay: idx >= 2,
      });
      // Légère double voix désaccordée façon synthé analogique
      this.playTone(hz * 1.004, duration, 'triangle', volume * 0.45, null, 0, {
        bus: 'music',
        attack: Math.min(0.50, duration * 0.28),
        sustainRatio: 0.70,
        filterFreq: cutoff * 1.1,
        pan: -pan,
      });
    });
  }

  playNoise(
    duration = 0.08,
    volume = 0.05,
    filterFreq = 1200,
    filterType = 'bandpass',
    delay = 0,
    options = {},
  ) {
    const ctx = this._ensureContext();
    if (!ctx || !this._whiteNoise) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = options.pink ? this._pinkNoise : this._whiteNoise;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(filterFreq, now);
    if (options.filterEndFreq) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(80, options.filterEndFreq), now + duration);
    }
    if (options.Q) flt.Q.setValueAtTime(options.Q, now);

    const gain = ctx.createGain();
    const vol = Math.max(0.0008, volume * (options.atten ?? 1));
    const attack = Math.min(options.attack ?? 0.005, duration * 0.3);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(vol, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    src.connect(flt);
    flt.connect(gain);
    const bus = options.bus === 'music'
      ? (this.musicBus ?? ctx.destination)
      : (options.bus === 'ambience' ? (this.ambienceBus ?? ctx.destination) : (this.sfxBus ?? ctx.destination));
    this._connectToBus(gain, bus, options.pan ?? 0);

    const startOffset = Math.random() * 0.8;
    src.start(now, startOffset, duration + 0.03);
  }

  // --- MISE À JOUR CONTINUE : MUSIQUE DE FOND RICHE + AMBIANCE DE PROXIMITÉ ---

  update(dt, game) {
    if (this.muted || !game) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    const state = game.stateMachine?.current ?? GAME_STATES.MENU;
    const now = this.ctx.currentTime;

    if (state !== this._lastState) {
      if (state === GAME_STATES.WIN) {
        this.playEffect('victory_fanfare');
      } else if (state === GAME_STATES.GAMEOVER) {
        this.playEffect('gameover_sting');
      }
      this._lastState = state;
    }

    // Filtre passe-bas musical en Pause (effet cloison étanche)
    if (this.musicFilter) {
      const targetCutoff = state === GAME_STATES.PAUSE
        ? 380
        : (state === GAME_STATES.MENU || state === GAME_STATES.INTRO ? 2600 : 4200);
      this.musicFilter.frequency.setTargetAtTime(targetCutoff, now, 0.16);
    }

    if (state === GAME_STATES.PLAYING) {
      this._updateProximityAmbience(dt, game);
    } else {
      this._fadeOutAmbience();
    }

    if (state === GAME_STATES.PAUSE || state === GAME_STATES.WIN || state === GAME_STATES.GAMEOVER) {
      return;
    }

    this._updateAdaptiveMusic(dt, game, state);
  }

  _fadeOutAmbience() {
    if (!this._ambienceNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    this._ambienceNodes.hullGain.gain.setTargetAtTime(0.0001, now, 0.2);
    this._ambienceNodes.windGain.gain.setTargetAtTime(0.0001, now, 0.15);
  }

  _updateProximityAmbience(dt, game) {
    if (!this._ambienceNodes || !this.ctx || !game.shipMap || !game.player) return;
    const now = this.ctx.currentTime;
    const sector = game.shipMap.currentSector;
    if (!sector) return;

    const sectorId = sector.id;
    const player = game.player;
    const themeId = sector.themeId ?? 'command_cargo';

    // 1. Bourdonnement de coque adapté à l'aile
    const hullFreq = themeId === 'reactor_core'
      ? 46
      : (themeId === 'labo_sanctuary' ? 66 : (themeId === 'medical_tech' ? 60 : 54));
    const hullVol = themeId === 'reactor_core' ? 0.048 : (themeId === 'labo_sanctuary' ? 0.020 : 0.032);
    this._ambienceNodes.hullOsc.frequency.setTargetAtTime(hullFreq, now, 0.4);
    this._ambienceNodes.hullOsc2.frequency.setTargetAtTime(hullFreq * 1.5, now, 0.4);
    this._ambienceNodes.hullGain.gain.setTargetAtTime(hullVol, now, 0.25);

    // 2. Vent de dépressurisation spatialisé selon la brèche ouverte la plus proche
    const openBreaches = (game.breachSystem?.getSectorBreaches(sectorId) ?? []).filter((b) => !b.repaired);
    if (openBreaches.length > 0) {
      let closest = openBreaches[0];
      let bestDist = Infinity;
      for (const b of openBreaches) {
        const d = Math.hypot(b.x - player.x, b.y - player.y);
        if (d < bestDist) {
          bestDist = d;
          closest = b;
        }
      }
      const proximity = clamp(1 - bestDist / 680, 0.14, 1.0);
      const multiBoost = Math.min(1.35, 1 + (openBreaches.length - 1) * 0.2);
      const targetWindVol = (0.026 + proximity * 0.105) * multiBoost;
      const targetWindFreq = 420 + proximity * 640 + Math.sin(now * 2.1) * 65;
      const pan = clamp((closest.x - player.x) / 420, -0.85, 0.85);

      this._ambienceNodes.windGain.gain.setTargetAtTime(targetWindVol, now, 0.12);
      this._ambienceNodes.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.15);
      if (this._ambienceNodes.windPanner) {
        this._ambienceNodes.windPanner.pan.setTargetAtTime(pan, now, 0.10);
      }
    } else {
      this._ambienceNodes.windGain.gain.setTargetAtTime(0.0001, now, 0.18);
    }

    // 3. Battement cardiaque + bip casque quand l'oxygène localisé est bas
    const roomO2 = game.breachSystem?.getRoomOxygen(sectorId) ?? 100;
    const warnO2 = CONFIG.oxygen.warningThreshold;
    const critO2 = CONFIG.oxygen.criticalThreshold;
    if (roomO2 <= warnO2) {
      this._heartbeatTimer -= dt;
      if (this._heartbeatTimer <= 0) {
        const severity = clamp(1 - roomO2 / warnO2, 0, 1);
        this._heartbeatTimer = 1.05 - severity * 0.48;
        this.playTone(64, 0.11, 'sine', 0.085 + severity * 0.05, 42, 0, { bus: 'ambience' });
        this.playTone(58, 0.10, 'sine', 0.068 + severity * 0.04, 38, 0.14, { bus: 'ambience' });
        if (roomO2 <= critO2) {
          this.playTone(980, 0.05, 'sine', 0.035, 920, 0.02, { bus: 'ambience' });
        }
      }
    } else {
      this._heartbeatTimer = 0.2;
    }

    // 4. Grincement métallique lointain occasionnel dans la coque
    this._hullCreakTimer -= dt;
    if (this._hullCreakTimer <= 0) {
      this._hullCreakTimer = 10 + Math.random() * 10;
      const pan = (Math.random() - 0.5) * 1.4;
      this.playTone(98 + Math.random() * 36, 0.65, 'triangle', 0.02, 68 + Math.random() * 20, 0, {
        bus: 'ambience',
        pan,
        filterFreq: 260,
        attack: 0.18,
      });
    }

    // 5. Pulsation grave de proximité d'un Boss dans la salle
    const roomBoss = (game.enemies ?? []).find((e) => e.isBoss && e.alive && e.sectorId === sectorId);
    if (roomBoss) {
      this._bossRumbleTimer -= dt;
      if (this._bossRumbleTimer <= 0) {
        const d = Math.hypot(roomBoss.x - player.x, roomBoss.y - player.y);
        const prox = clamp(1 - d / 780, 0.18, 1.0);
        this._bossRumbleTimer = roomBoss.engaged ? 1.15 : 2.1;
        const pan = clamp((roomBoss.x - player.x) / 460, -0.8, 0.8);
        this.playTone(46, 0.55, 'sawtooth', 0.042 * prox, 34, 0, {
          bus: 'ambience',
          pan,
          filterFreq: 130,
          attack: 0.14,
        });
      }
    }

    // 6. Petits gazouillis amicaux de proximité des PNJ (UNIT-8, GLORP, BEEP-O2)
    const roomNpcs = game.npcQuestSystem?.getSectorNpcs(sectorId) ?? [];
    if (roomNpcs.length > 0) {
      this._npcChirpTimer -= dt;
      if (this._npcChirpTimer <= 0) {
        this._npcChirpTimer = 5.5 + Math.random() * 4.5;
        const npc = roomNpcs[0];
        const d = Math.hypot(npc.x - player.x, npc.y - player.y);
        if (d < 420) {
          this.playEffect(`npc_${npc.id}`, {
            x: npc.x,
            y: npc.y,
            playerX: player.x,
            playerY: player.y,
            volume: 0.48,
          });
        }
      }
    }

    // 7. Bulles subtiles près de la cuve du Labo
    if (sector.labDepositConsole) {
      const lc = sector.labDepositConsole;
      const d = Math.hypot(lc.x - player.x, lc.y - player.y);
      if (d < 340) {
        this._labBubbleTimer -= dt;
        if (this._labBubbleTimer <= 0) {
          this._labBubbleTimer = 1.6 + Math.random() * 1.8;
          const pan = clamp((lc.x - player.x) / 400, -0.75, 0.75);
          const f = 320 + Math.random() * 240;
          this.playTone(f, 0.09, 'sine', 0.028 * (1 - d / 380), f * 1.65, 0, {
            bus: 'ambience',
            pan,
          });
        }
      }
    }
  }

  _updateAdaptiveMusic(dt, game, state) {
    let mood = 'menu';
    let bossTier = null;
    let inCombat = false;

    if (state === GAME_STATES.MENU || state === GAME_STATES.INTRO) {
      mood = 'menu';
    } else if (state === GAME_STATES.PLAYING && game.shipMap?.currentSector) {
      const sec = game.shipMap.currentSector;
      const engagedBoss = (game.enemies ?? []).find(
        (e) => e.isBoss && e.alive && e.engaged && e.sectorId === sec.id,
      );
      if (engagedBoss) {
        mood = 'boss';
        bossTier = engagedBoss.tierKey;
      } else {
        mood = TRACKS[sec.themeId] ? sec.themeId : 'command_cargo';
        inCombat = (game.shipMap.getActiveEnemyCount?.(game, sec.id) ?? 0) > 0;
      }
    }

    // Réaligne proprement sur le début de mesure lors d'un vrai changement de thème (ex: entrée Labo ou Boss !)
    if (mood !== this._currentMood) {
      this._currentMood = mood;
      this._musicStep = 0;
      this._musicAccum = 0.5; // Déclenche immédiatement la 1re note du nouveau thème !
    }

    const targetCombat = (mood === 'boss' || inCombat) ? 1 : 0;
    this._combatBlend += (targetCombat - this._combatBlend) * Math.min(1, dt * 2.6);

    const track = TRACKS[mood] ?? TRACKS.command_cargo;
    const bpm = (mood === 'boss' && bossTier === 'tier3') ? 142 : track.bpm;
    const stepSec = 60 / (bpm * track.subdiv);

    this._musicAccum += dt;
    if (this._musicAccum < stepSec) return;
    this._musicAccum = Math.min(this._musicAccum - stepSec, stepSec);

    const step = this._musicStep % 32;
    const barIdx = Math.floor(step / 8); // 0..3 (4 mesures)
    const barStep = step % 8;
    const phrase = Math.floor(this._musicStep / 32);
    this._musicStep += 1;

    // 1. COUCHE NAPPE HARMONIQUE CHAUDE (toutes les mesures = zéro vide sonore !)
    if (barStep === 0) {
      const chord = track.chords[barIdx % track.chords.length];
      const padVol = mood === 'boss' ? 0.115 : (mood === 'menu' ? 0.105 : 0.095);
      this._playWarmPadChord(chord, stepSec * 8.4, padVol, track.padCutoff + this._combatBlend * 420);
    }

    // 2. COUCHE LIGNE DE BASSE PULSATILE (toujours présente, plus mordante en combat & boss !)
    const bassMidi = track.bass[step];
    if (bassMidi > 0) {
      const isBoss = mood === 'boss';
      const bassVol = isBoss ? 0.16 : (mood === 'labo_sanctuary' ? 0.11 : (0.125 + this._combatBlend * 0.045));
      const bassWave = (isBoss || this._combatBlend > 0.35 || mood === 'reactor_core') ? 'sawtooth' : 'triangle';
      const bassCut = isBoss ? 860 : (460 + this._combatBlend * 380);
      this.playTone(midiToHz(bassMidi), stepSec * 0.92, bassWave, bassVol, null, 0, {
        bus: 'music',
        attack: 0.008,
        filterFreq: bassCut,
        Q: isBoss ? 2.4 : 1.2,
      });
      // Renfort sub-basse ronde sur les temps forts (0 et 4 de chaque mesure)
      if (barStep === 0 || barStep === 4) {
        this.playTone(midiToHz(bassMidi - 12), stepSec * 1.8, 'sine', bassVol * 0.85, null, 0, {
          bus: 'music',
          attack: 0.012,
        });
      }
    }

    // 3. COUCHE ARPÈGE SPATIAL STÉRÉO (mouvement continu qui installe la vibe sci-fi !)
    const arpMidi = track.arp[step];
    if (arpMidi > 0) {
      const arpVol = mood === 'boss' ? 0.078 : (mood === 'menu' ? 0.075 : 0.068);
      const pan = ((step % 4 < 2) ? -0.45 : 0.45);
      this.playTone(midiToHz(arpMidi), stepSec * 1.35, 'triangle', arpVol, null, 0, {
        bus: 'music',
        attack: 0.012,
        filterFreq: 1900 + this._combatBlend * 700,
        pan,
        sendDelay: true,
      });
    }

    // 4. COUCHE MÉLODIE THÉMATIQUE (présente et expressive, avec variation d'octave sur Boss 3 !)
    const leadMidi = track.lead[step];
    if (leadMidi > 0 && (phrase % 3 !== 2 || mood === 'boss' || mood === 'menu')) {
      const octaveBump = (mood === 'boss' && bossTier === 'tier3' && phrase % 2 === 1) ? 12 : 0;
      const leadVol = mood === 'boss' ? 0.095 : (mood === 'menu' ? 0.085 : 0.076);
      const pan = ((barIdx % 2 === 0) ? -0.22 : 0.22);
      this.playTone(midiToHz(leadMidi + octaveBump), stepSec * 2.2, track.leadType, leadVol, null, 0, {
        bus: 'music',
        attack: 0.02,
        sustainRatio: 0.45,
        filterFreq: mood === 'boss' ? 2300 : 1850,
        pan,
        sendDelay: true,
      });
    }

    // 5. COUCHE RYTHMIQUE & PERCUSSIONS (toujours un pouls léger en exploration, explosif en combat & boss !)
    const isBoss = mood === 'boss';
    const percIntensity = isBoss ? 1.0 : (mood === 'labo_sanctuary' ? 0.0 : Math.max(0.32, this._combatBlend));
    if (percIntensity > 0.05) {
      // Kick feutré sur 0 et 4 (+ contretemps en combat/boss)
      const kickHit = barStep === 0
        || (barStep === 4 && (percIntensity > 0.45 || track.groove !== 'cinematic'))
        || ((isBoss || this._combatBlend > 0.5) && barStep === 6);
      if (kickHit) {
        this.playTone(108, 0.14, 'sine', 0.17 * percIntensity, 36, 0, {
          bus: 'music',
          attack: 0.003,
        });
        this.playNoise(0.03, 0.032 * percIntensity, 780, 'lowpass', 0, { bus: 'music' });
      }

      // Caisse claire / claquement industriel sur 2 et 6 en combat/boss (ou discret sur 4 en exploration)
      const snareHit = isBoss
        ? (barStep === 2 || barStep === 6)
        : (this._combatBlend > 0.35 ? (barStep === 2 || barStep === 6) : (barStep === 4 && track.groove !== 'cinematic'));
      if (snareHit) {
        const sVol = (isBoss ? 0.09 : (0.045 + this._combatBlend * 0.045)) * percIntensity;
        this.playNoise(0.095, sVol, 1850, 'bandpass', 0, { bus: 'music', Q: 1.1 });
        this.playTone(195, 0.07, 'triangle', sVol * 0.8, 92, 0, { bus: 'music' });
      }

      // Hi-hat / cliquetis mécanique subtil sur les contretemps
      if (barStep % 2 === 1 && (isBoss || this._combatBlend > 0.25 || track.groove === 'tech' || track.groove === 'heavy')) {
        this.playNoise(0.032, 0.026 * percIntensity, 4200, 'highpass', 0, {
          bus: 'music',
          pan: (barStep === 1 || barStep === 5) ? -0.35 : 0.35,
        });
      }
    }
  }

  // --- PACK FOLEY & SFX TACTILES (PÂTE À MODELER / SCI-FI) ---

  playEffect(name, spatial = null) {
    const { pan, atten } = this._computeSpatial(spatial);
    const sp = { pan, atten };

    switch (name) {
      case 'footstep': {
        this._footstepAlt = 1 - this._footstepAlt;
        const baseF = this._footstepAlt === 0 ? 108 : 96;
        this.playTone(baseF, 0.048, 'triangle', 0.042, 48, 0, { ...sp, pitchJitter: 0.08 });
        this.playNoise(0.032, 0.022, 520, 'lowpass', 0, { ...sp, pink: true });
        break;
      }
      case 'wrench_swing':
        this.playNoise(0.09, 0.042, 950, 'bandpass', 0, { ...sp, filterEndFreq: 420, Q: 1.5 });
        this.playTone(280, 0.085, 'triangle', 0.055, 118, 0, { ...sp, pitchJitter: 0.08 });
        break;
      case 'wrench_hit':
        this.playTone(420, 0.07, 'triangle', 0.085, 140, 0, { ...sp, pitchJitter: 0.10 });
        this.playTone(980, 0.045, 'sine', 0.048, 620, 0.005, { ...sp, pitchJitter: 0.12 });
        this.playNoise(0.07, 0.065, 1100, 'bandpass', 0, { ...sp, filterEndFreq: 380, Q: 1.4 });
        break;
      case 'dash':
        this.playNoise(0.14, 0.068, 1300, 'bandpass', 0, { ...sp, filterEndFreq: 2600, Q: 1.1 });
        this.playTone(210, 0.11, 'sawtooth', 0.048, 460, 0, { ...sp, filterFreq: 1400 });
        break;
      case 'dash_cancel':
        this.playNoise(0.15, 0.075, 1500, 'bandpass', 0, { ...sp, filterEndFreq: 3200, Q: 1.2 });
        this.playTone(340, 0.10, 'triangle', 0.065, 860, 0, sp);
        this.playTone(680, 0.09, 'sine', 0.05, 1180, 0.03, sp);
        break;
      case 'shoot':
      case 'shoot_plasma_pistol':
        this.playTone(680, 0.08, 'triangle', 0.065, 220, 0, { ...sp, pitchJitter: 0.07 });
        this.playTone(1120, 0.045, 'sine', 0.035, 360, 0, { ...sp, pitchJitter: 0.09 });
        this.playNoise(0.035, 0.032, 2400, 'highpass', 0, sp);
        break;
      case 'shoot_pulse_rifle':
        this.playTone(520, 0.065, 'sawtooth', 0.055, 175, 0, { ...sp, filterFreq: 1800, pitchJitter: 0.08 });
        this.playNoise(0.04, 0.042, 1900, 'bandpass', 0, sp);
        break;
      case 'shoot_scatter_blaster':
        this.playTone(165, 0.15, 'sawtooth', 0.095, 52, 0, { ...sp, filterFreq: 720 });
        this.playNoise(0.16, 0.11, 1400, 'bandpass', 0, { ...sp, filterEndFreq: 380, Q: 0.8 });
        break;
      case 'shoot_heavy_rail':
      case 'shoot_rail':
        this.playTone(135, 0.28, 'sawtooth', 0.11, 38, 0, { ...sp, filterFreq: 950 });
        this.playTone(880, 0.20, 'triangle', 0.075, 160, 0.01, { ...sp, sendDelay: true });
        this.playNoise(0.22, 0.10, 2600, 'bandpass', 0, { ...sp, filterEndFreq: 520, Q: 1.0 });
        break;
      case 'projectile_wall':
        this.playTone(260, 0.045, 'triangle', 0.038, 120, 0, { ...sp, pitchJitter: 0.16 });
        this.playNoise(0.04, 0.03, 1800, 'bandpass', 0, sp);
        break;
      case 'weapon_swap':
        this.playTone(320, 0.045, 'triangle', 0.05, 480, 0, sp);
        this.playTone(580, 0.055, 'sine', 0.045, 720, 0.045, sp);
        break;
      case 'hit':
        this.playTone(155, 0.14, 'sawtooth', 0.095, 56, 0, { ...sp, filterFreq: 680 });
        this.playNoise(0.09, 0.075, 700, 'lowpass', 0, { ...sp, pink: true });
        break;
      case 'enemy_hit':
        this.playTone(240, 0.075, 'triangle', 0.058, 115, 0, { ...sp, pitchJitter: 0.14 });
        this.playNoise(0.06, 0.048, 950, 'bandpass', 0, { ...sp, filterEndFreq: 340, Q: 2.2 });
        break;
      case 'enemy_death':
        this.playTone(210, 0.15, 'sawtooth', 0.075, 62, 0, { ...sp, filterFreq: 760, pitchJitter: 0.1 });
        this.playNoise(0.14, 0.07, 1100, 'bandpass', 0.01, { ...sp, filterEndFreq: 260, Q: 1.8 });
        this.playTone(460, 0.08, 'sine', 0.04, 680, 0.05, sp);
        break;
      case 'boss_death':
        this.playTone(95, 0.65, 'sawtooth', 0.13, 28, 0, { ...sp, filterFreq: 480 });
        this.playNoise(0.55, 0.12, 950, 'lowpass', 0, { ...sp, pink: true });
        this.playTone(392, 0.20, 'triangle', 0.07, null, 0.20, { ...sp, sendDelay: true });
        this.playTone(523, 0.26, 'triangle', 0.075, null, 0.34, { ...sp, sendDelay: true });
        this.playTone(659, 0.38, 'sine', 0.08, null, 0.48, { ...sp, sendDelay: true });
        break;
      case 'spitter_shoot':
        this.playTone(340, 0.11, 'sine', 0.055, 160, 0, { ...sp, pitchJitter: 0.1 });
        this.playNoise(0.09, 0.052, 1600, 'bandpass', 0, { ...sp, filterEndFreq: 720, Q: 2.4 });
        break;
      case 'telegraph':
        this.playTone(230, 0.09, 'sine', 0.042, 330, 0, { ...sp, pitchJitter: 0.06 });
        break;
      case 'boss_roar':
        this.playTone(118, 0.42, 'sawtooth', 0.10, 52, 0, { ...sp, filterFreq: 460, Q: 2.5 });
        this.playTone(172, 0.36, 'triangle', 0.07, 68, 0.04, { ...sp, filterFreq: 600 });
        this.playNoise(0.32, 0.075, 580, 'bandpass', 0.02, { ...sp, pink: true, Q: 1.5 });
        break;
      case 'boss_laser_charge':
        this.playTone(160, 0.78, 'sawtooth', 0.065, 760, 0, { ...sp, filterFreq: 900, filterEndFreq: 2800 });
        this.playTone(320, 0.76, 'sine', 0.05, 1280, 0.04, sp);
        break;
      case 'boss_laser_fire':
        this.playTone(110, 0.46, 'sawtooth', 0.12, 48, 0, { ...sp, filterFreq: 1100 });
        this.playTone(620, 0.42, 'square', 0.065, 290, 0, { ...sp, filterFreq: 1900 });
        this.playNoise(0.45, 0.11, 2200, 'bandpass', 0, { ...sp, filterEndFreq: 680, Q: 1.0 });
        break;
      case 'repair_tick':
        this.playTone(760, 0.032, 'triangle', 0.038, 1080, 0, { ...sp, pitchJitter: 0.14 });
        this.playNoise(0.035, 0.028, 3200, 'highpass', 0.01, sp);
        break;
      case 'breach_step':
        this.playTone(480, 0.09, 'triangle', 0.062, 660, 0, sp);
        this.playTone(720, 0.08, 'sine', 0.045, 880, 0.06, sp);
        break;
      case 'breach_sealed':
        this.playNoise(0.14, 0.055, 1800, 'bandpass', 0, { ...sp, filterEndFreq: 600 });
        this.playTone(523, 0.11, 'triangle', 0.068, null, 0.02, sp);
        this.playTone(659, 0.12, 'triangle', 0.068, null, 0.09, sp);
        this.playTone(784, 0.22, 'sine', 0.075, null, 0.16, { ...sp, sendDelay: true });
        break;
      case 'breach_reopen':
        this.playTone(190, 0.20, 'sawtooth', 0.08, 82, 0, { ...sp, filterFreq: 750 });
        this.playNoise(0.18, 0.065, 900, 'bandpass', 0, sp);
        break;
      case 'reinforcement':
        this.playTone(215, 0.14, 'square', 0.055, 155, 0, { ...sp, filterFreq: 950 });
        this.playTone(175, 0.16, 'square', 0.055, 125, 0.13, { ...sp, filterFreq: 950 });
        break;
      case 'door_open':
        this.playNoise(0.14, 0.052, 1600, 'bandpass', 0, { ...sp, filterEndFreq: 520, pink: true });
        this.playTone(145, 0.11, 'triangle', 0.055, 92, 0.02, sp);
        break;
      case 'door_locked':
        this.playTone(160, 0.08, 'square', 0.055, 115, 0, { ...sp, filterFreq: 700 });
        this.playTone(130, 0.08, 'square', 0.048, 98, 0.07, { ...sp, filterFreq: 700 });
        break;
      case 'room_unlocked':
        this.playNoise(0.10, 0.038, 2200, 'bandpass', 0, sp);
        this.playTone(480, 0.10, 'sine', 0.06, null, 0.02, sp);
        this.playTone(720, 0.18, 'sine', 0.068, null, 0.10, { ...sp, sendDelay: true });
        break;
      case 'room_entry':
        this.playTone(310, 0.11, 'sine', 0.045, 420, 0, { ...sp, sendDelay: true });
        break;
      case 'room_live':
        this.playTone(520, 0.08, 'triangle', 0.055, 660, 0, sp);
        break;
      case 'pickup_vial':
        this.playTone(540, 0.08, 'sine', 0.06, 720, 0, sp);
        this.playTone(760, 0.12, 'sine', 0.065, 980, 0.06, { ...sp, sendDelay: true });
        break;
      case 'pickup_upgrade':
      case 'chest_open':
        this.playNoise(0.08, 0.042, 1700, 'bandpass', 0, sp);
        this.playTone(460, 0.09, 'triangle', 0.065, null, 0.02, sp);
        this.playTone(620, 0.10, 'triangle', 0.065, null, 0.09, sp);
        this.playTone(880, 0.18, 'sine', 0.075, null, 0.16, { ...sp, sendDelay: true });
        break;
      case 'hatch_open':
        this.playTone(125, 0.22, 'sawtooth', 0.085, 62, 0, { ...sp, filterFreq: 420 });
        this.playNoise(0.18, 0.07, 920, 'bandpass', 0.03, { ...sp, filterEndFreq: 380 });
        this.playTone(523, 0.14, 'triangle', 0.07, null, 0.12, sp);
        this.playTone(659, 0.16, 'triangle', 0.07, null, 0.22, sp);
        this.playTone(784, 0.18, 'triangle', 0.075, null, 0.32, sp);
        this.playTone(1046, 0.34, 'sine', 0.085, null, 0.42, { ...sp, sendDelay: true });
        break;
      case 'secret_found':
        this.playTone(392, 0.11, 'sine', 0.065, null, 0, sp);
        this.playTone(523, 0.12, 'sine', 0.065, null, 0.09, sp);
        this.playTone(659, 0.18, 'sine', 0.072, null, 0.18, { ...sp, sendDelay: true });
        break;
      case 'npc_unit8':
        this.playTone(560, 0.065, 'square', 0.042, 740, 0, { ...sp, filterFreq: 1600, pitchJitter: 0.08 });
        this.playTone(820, 0.055, 'triangle', 0.045, 620, 0.065, { ...sp, pitchJitter: 0.08 });
        this.playTone(960, 0.07, 'sine', 0.04, 1140, 0.12, sp);
        break;
      case 'npc_glorp':
        this.playTone(340, 0.09, 'sine', 0.052, 520, 0, { ...sp, pitchJitter: 0.1 });
        this.playTone(480, 0.11, 'triangle', 0.046, 360, 0.08, { ...sp, filterFreq: 1200, pitchJitter: 0.1 });
        this.playTone(420, 0.09, 'sine', 0.048, 610, 0.17, sp);
        break;
      case 'npc_beep_o2':
        this.playTone(660, 0.08, 'sine', 0.05, null, 0, sp);
        this.playTone(880, 0.09, 'sine', 0.052, null, 0.075, sp);
        this.playTone(1174, 0.12, 'sine', 0.045, null, 0.15, { ...sp, sendDelay: true });
        break;
      case 'confinement_tick':
        this.playTone(380 + (spatial?.ratio ?? 0) * 420, 0.14, 'sine', 0.042, 420 + (spatial?.ratio ?? 0) * 460, 0, sp);
        break;
      case 'comic_next':
        this.playTone(340, 0.07, 'triangle', 0.048, 480, 0, sp);
        break;
      case 'scientist_slump':
        this.playTone(215, 0.28, 'sine', 0.055, 105, 0, { ...sp, sendDelay: true });
        this.playTone(145, 0.38, 'triangle', 0.048, 72, 0.14, sp);
        break;
      case 'egg_fall':
        this.playTone(720, 1.0, 'sine', 0.055, 150, 0, { ...sp, sendDelay: true });
        this.playNoise(0.95, 0.045, 1400, 'bandpass', 0.02, { ...sp, filterEndFreq: 380, pink: true });
        break;
      case 'egg_crash':
        this.playTone(125, 0.42, 'sawtooth', 0.10, 38, 0, { ...sp, filterFreq: 520 });
        this.playNoise(0.38, 0.10, 900, 'lowpass', 0, { ...sp, pink: true });
        this.playTone(540, 0.32, 'sine', 0.055, 860, 0.10, { ...sp, sendDelay: true });
        break;
      case 'cure_chime':
        this.playTone(440, 0.15, 'sine', 0.055, 554, 0, { ...sp, sendDelay: true });
        this.playTone(554, 0.16, 'sine', 0.055, 659, 0.11, { ...sp, sendDelay: true });
        this.playTone(659, 0.30, 'sine', 0.065, 880, 0.22, { ...sp, sendDelay: true });
        break;
      case 'launch_thruster':
        this.playTone(95, 0.65, 'sawtooth', 0.075, 290, 0, { ...sp, filterFreq: 750 });
        this.playNoise(0.75, 0.085, 680, 'lowpass', 0, { ...sp, filterEndFreq: 1900, pink: true });
        break;
      case 'ship_ambush':
        this.playTone(145, 0.32, 'sawtooth', 0.095, 52, 0, { ...sp, filterFreq: 680 });
        this.playNoise(0.28, 0.09, 1200, 'bandpass', 0.01, sp);
        this.playTone(440, 0.14, 'square', 0.055, 220, 0.15, { ...sp, filterFreq: 1400 });
        this.playTone(440, 0.16, 'square', 0.055, 195, 0.35, { ...sp, filterFreq: 1400 });
        break;
      case 'victory_fanfare':
        this.playTone(587, 0.16, 'triangle', 0.075, null, 0, { sendDelay: true });
        this.playTone(740, 0.16, 'triangle', 0.075, null, 0.14, { sendDelay: true });
        this.playTone(880, 0.18, 'triangle', 0.08, null, 0.28, { sendDelay: true });
        this.playTone(1174, 0.55, 'sine', 0.09, null, 0.44, { sendDelay: true });
        break;
      case 'gameover_sting':
        this.playTone(293, 0.26, 'triangle', 0.075, 261, 0, { sendDelay: true });
        this.playTone(220, 0.32, 'triangle', 0.07, 174, 0.24, { sendDelay: true });
        this.playTone(146, 0.65, 'sawtooth', 0.065, 92, 0.50, { filterFreq: 480 });
        break;
      default:
        break;
    }
  }
}
