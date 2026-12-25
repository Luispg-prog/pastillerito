import {AlarmToneId} from '../types';
import {getCustomAlarmAudio} from './fileDb';

export interface AlarmTonePreset {
  id: Exclude<AlarmToneId, 'custom'>;
  label: string;
  description: string;
}

export const ALARM_TONE_PRESETS: AlarmTonePreset[] = [
  {
    id: 'melodia_suave',
    label: 'Melodía suave',
    description: 'Arpegio cálido de campanillas con armonía',
  },
  {
    id: 'campana_clasica',
    label: 'Campana clásica',
    description: 'Doble timbre nítido y tradicional de alta claridad',
  },
  {
    id: 'acorde_alegre',
    label: 'Acorde alegre',
    description: 'Progresión musical armónica y luminosa',
  },
  {
    id: 'vals_matinal',
    label: 'Vals matinal',
    description: 'Melodía rítmica en 3/4 con bajo armónico',
  },
  {
    id: 'carillon_cristal',
    label: 'Carillón brillante',
    description: 'Cascada musical aguda que atraviesa el ambiente',
  },
  {
    id: 'fanfarria_energia',
    label: 'Fanfarria de energía',
    description: 'Tema ascendente potente para despertar o recordar',
  },
  {
    id: 'alerta_clinica',
    label: 'Tono despertador',
    description: 'Pulso rítmico firme para no pasarlo por alto',
  },
  {
    id: 'sirena_fuerte',
    label: 'Alarma máxima',
    description: 'Señal armónica intensa de máximo alcance',
  },
];

let sharedAudioCtx: AudioContext | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let activeLoopTimer: number | null = null;
let activePreviewEndTimer: number | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeNodes: AudioNode[] = [];
let currentlyPlaying = false;
let playbackGeneration = 0;

const presetBufferCache = new Map<string, AudioBuffer>();
let silentKeepAliveEl: HTMLAudioElement | null = null;
let silentKeepAliveDesired = false;
let silentKeepAliveUrl: string | null = null;

function createSilentWavBlobUrl(): string {
  const sampleRate = 8000;
  const numSamples = sampleRate; // 1 second of silence
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true); // 8-bit unsigned PCM
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);
  for (let i = 0; i < numSamples; i++) {
    view.setUint8(44 + i, 128); // silence midpoint
  }
  return URL.createObjectURL(new Blob([buffer], {type: 'audio/wav'}));
}

export function setBackgroundAudioKeepAlive(enabled: boolean): void {
  silentKeepAliveDesired = enabled;
  if (typeof window === 'undefined') return;
  if (!enabled) {
    if (silentKeepAliveEl) {
      try {
        silentKeepAliveEl.pause();
      } catch {
        // Ignore pause errors
      }
    }
    return;
  }
  if (currentlyPlaying) return;
  try {
    if (!silentKeepAliveUrl) {
      silentKeepAliveUrl = createSilentWavBlobUrl();
    }
    if (!silentKeepAliveEl) {
      const el = new Audio(silentKeepAliveUrl);
      el.loop = true;
      el.volume = 0.01;
      el.setAttribute('playsinline', 'true');
      silentKeepAliveEl = el;
    }
    if (silentKeepAliveEl.paused) {
      void silentKeepAliveEl.play().catch(() => {
        // Autoplay may still await direct user interaction
      });
    }
  } catch {
    // Ignore unsupported audio errors
  }
}

export function setAlarmMediaSession(
  title: string,
  subtitle: string,
  onStop?: () => void
): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist: subtitle || 'Pastillerito',
      album: 'Recordatorio de medicación',
      artwork: [{src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
    });
    navigator.mediaSession.playbackState = 'playing';
    if (onStop) {
      const stopHandler = () => onStop();
      navigator.mediaSession.setActionHandler('pause', stopHandler);
      navigator.mediaSession.setActionHandler('stop', stopHandler);
    }
  } catch {
    // Ignore MediaSession errors
  }
}

export function clearAlarmMediaSession(): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = 'none';
    navigator.mediaSession.setActionHandler('pause', null);
    navigator.mediaSession.setActionHandler('stop', null);
  } catch {
    // Ignore MediaSession cleanup errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
    sharedCompressor = null;
  }
  return sharedAudioCtx;
}

function getMasterOutput(ctx: AudioContext): AudioNode {
  if (!sharedCompressor || sharedCompressor.context !== ctx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-10, ctx.currentTime);
    comp.knee.setValueAtTime(10, ctx.currentTime);
    comp.ratio.setValueAtTime(6, ctx.currentTime);
    comp.attack.setValueAtTime(0.003, ctx.currentTime);
    comp.release.setValueAtTime(0.15, ctx.currentTime);
    comp.connect(ctx.destination);
    sharedCompressor = comp;
  }
  return sharedCompressor;
}

export async function unlockAlarmAudio(): Promise<void> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    // Browser may still require a direct interaction
  }
}

function scheduleToneNoteOnContext(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  volume: number,
  type: OscillatorType = 'triangle',
  peakScale = 0.55,
  trackNodes = false
) {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  // Boosted gain routed into master DynamicsCompressorNode for loud, clean output
  const safeGain = Math.max(0.02, Math.min(1.4, volume * peakScale));
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(safeGain, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(dest);

  osc.start(start);
  osc.stop(start + durationSec + 0.03);
  if (trackNodes) {
    activeNodes.push(osc, gain);
  }
}

function renderBuiltInPhraseNotes(
  ctx: BaseAudioContext,
  dest: AudioNode,
  toneId: Exclude<AlarmToneId, 'custom'>,
  volume: number,
  trackNodes: boolean
): number {
  const scheduleToneNote = (
    _ctx: BaseAudioContext,
    freq: number,
    startOffsetSec: number,
    durationSec: number,
    vol: number,
    type: OscillatorType = 'triangle',
    peakScale = 0.55
  ) => {
    scheduleToneNoteOnContext(
      ctx,
      dest,
      freq,
      startOffsetSec,
      durationSec,
      vol,
      type,
      peakScale,
      trackNodes
    );
  };

  switch (toneId) {
    case 'melodia_suave': {
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
      notes.forEach((f, idx) => {
        scheduleToneNote(ctx, f, idx * 0.16, 0.78, volume, 'triangle', 0.58);
        scheduleToneNote(ctx, f * 2, idx * 0.16, 0.42, volume, 'sine', 0.25);
      });
      scheduleToneNote(ctx, 261.63, 0, 1.3, volume, 'sine', 0.35);
      return 2400;
    }
    case 'campana_clasica': {
      const hits = [
        {t: 0.0, f: 880},
        {t: 0.26, f: 1174.66},
        {t: 0.85, f: 880},
        {t: 1.11, f: 1174.66},
      ];
      hits.forEach(({t, f}) => {
        scheduleToneNote(ctx, f, t, 0.55, volume, 'triangle', 0.72);
        scheduleToneNote(ctx, f * 2.0, t, 0.32, volume, 'sine', 0.3);
      });
      return 2300;
    }
    case 'acorde_alegre': {
      const chords: {t: number; freqs: number[]; dur: number}[] = [
        {t: 0.0, freqs: [261.63, 523.25, 659.25, 783.99], dur: 0.38},
        {t: 0.36, freqs: [293.66, 587.33, 739.99, 880.0], dur: 0.38},
        {t: 0.72, freqs: [329.63, 659.25, 783.99, 1046.5], dur: 0.8},
      ];
      chords.forEach((c) => {
        c.freqs.forEach((f) => {
          scheduleToneNote(ctx, f, c.t, c.dur, volume, 'triangle', 0.42);
        });
      });
      return 2250;
    }
    case 'vals_matinal': {
      // 3/4 waltz feel: bass + two bright chords, twice
      const bars = [0.0, 0.9];
      bars.forEach((offset, i) => {
        const root = i === 0 ? 261.63 : 293.66;
        const hi = i === 0 ? [523.25, 659.25, 783.99] : [587.33, 783.99, 987.77];
        scheduleToneNote(ctx, root, offset, 0.35, volume, 'triangle', 0.55);
        hi.forEach((f) => scheduleToneNote(ctx, f, offset + 0.28, 0.24, volume, 'sine', 0.38));
        hi.forEach((f) => scheduleToneNote(ctx, f, offset + 0.56, 0.24, volume, 'sine', 0.38));
      });
      scheduleToneNote(ctx, 1046.5, 1.8, 0.55, volume, 'triangle', 0.6);
      return 2600;
    }
    case 'carillon_cristal': {
      const notes = [1046.5, 1318.5, 1567.98, 2093.0, 1567.98, 2093.0];
      notes.forEach((f, idx) => {
        scheduleToneNote(ctx, f, idx * 0.14, 0.52, volume, 'sine', 0.62);
        scheduleToneNote(ctx, f * 0.5, idx * 0.14, 0.52, volume, 'triangle', 0.32);
      });
      return 2200;
    }
    case 'fanfarria_energia': {
      const seq = [
        {t: 0.0, f: 523.25, d: 0.18},
        {t: 0.18, f: 659.25, d: 0.18},
        {t: 0.36, f: 783.99, d: 0.22},
        {t: 0.62, f: 1046.5, d: 0.45},
        {t: 1.15, f: 783.99, d: 0.18},
        {t: 1.35, f: 1046.5, d: 0.65},
      ];
      seq.forEach(({t, f, d}) => {
        scheduleToneNote(ctx, f, t, d, volume, 'sawtooth', 0.32);
        scheduleToneNote(ctx, f * 0.5, t, d, volume, 'triangle', 0.5);
      });
      return 2350;
    }
    case 'alerta_clinica': {
      const pulses = [0.0, 0.2, 0.4, 0.95, 1.15, 1.35];
      pulses.forEach((t, idx) => {
        const freq = idx % 3 === 2 ? 1174.66 : 932.33;
        scheduleToneNote(ctx, freq, t, 0.16, volume, 'square', 0.38);
        scheduleToneNote(ctx, freq * 0.5, t, 0.16, volume, 'triangle', 0.42);
      });
      return 2100;
    }
    case 'sirena_fuerte': {
      const hits = [
        {t: 0.0, f: 987.77},
        {t: 0.22, f: 1318.51},
        {t: 0.44, f: 987.77},
        {t: 0.66, f: 1318.51},
        {t: 1.05, f: 1567.98},
        {t: 1.3, f: 1318.51},
      ];
      hits.forEach(({t, f}) => {
        scheduleToneNote(ctx, f, t, 0.21, volume, 'sawtooth', 0.42);
        scheduleToneNote(ctx, f * 0.5, t, 0.21, volume, 'square', 0.34);
      });
      return 1900;
    }
  }
}

function playBuiltInPhrase(
  toneId: Exclude<AlarmToneId, 'custom'>,
  volume: number
): number {
  const ctx = getAudioContext();
  if (!ctx) return 2200;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  return renderBuiltInPhraseNotes(ctx, getMasterOutput(ctx), toneId, volume, true);
}

async function getPresetLoopBuffer(
  toneId: Exclude<AlarmToneId, 'custom'>
): Promise<AudioBuffer | null> {
  const cached = presetBufferCache.get(toneId);
  if (cached) return cached;
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as {webkitOfflineAudioContext?: typeof OfflineAudioContext})
      .webkitOfflineAudioContext;
  if (!OfflineCtx) return null;

  const durationByTone: Record<Exclude<AlarmToneId, 'custom'>, number> = {
    melodia_suave: 2.4,
    campana_clasica: 2.3,
    acorde_alegre: 2.25,
    vals_matinal: 2.6,
    carillon_cristal: 2.2,
    fanfarria_energia: 2.35,
    alerta_clinica: 2.1,
    sirena_fuerte: 1.9,
  };
  const durationSec = durationByTone[toneId] ?? 2.3;
  const sampleRate = 44100;
  try {
    const offline = new OfflineCtx(1, Math.ceil(sampleRate * durationSec), sampleRate);
    renderBuiltInPhraseNotes(offline, offline.destination, toneId, 1.0, false);
    const rendered = await offline.startRendering();
    presetBufferCache.set(toneId, rendered);
    return rendered;
  } catch {
    return null;
  }
}

export function stopAlarmPlayback(): void {
  playbackGeneration += 1;
  currentlyPlaying = false;

  if (activeLoopTimer !== null) {
    window.clearInterval(activeLoopTimer);
    activeLoopTimer = null;
  }
  if (activePreviewEndTimer !== null) {
    window.clearTimeout(activePreviewEndTimer);
    activePreviewEndTimer = null;
  }

  for (const node of activeNodes) {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        (node as OscillatorNode).stop();
      }
      node.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
  }
  activeNodes = [];

  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl.src = '';
    } catch {
      // Ignore cleanup errors
    }
    activeAudioEl = null;
  }

  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }

  clearAlarmMediaSession();
  if (silentKeepAliveDesired) {
    setBackgroundAudioKeepAlive(true);
  }
}

export function isAlarmAudioPlaying(): boolean {
  return currentlyPlaying;
}

export async function startAlarmPlayback(
  toneId: AlarmToneId,
  volume: number,
  loop: boolean,
  onEnded?: () => void,
  customAudioId?: string
): Promise<{fallbackUsed: boolean; blocked: boolean; playing: boolean}> {
  stopAlarmPlayback();
  const gen = playbackGeneration;
  await unlockAlarmAudio();
  if (gen !== playbackGeneration) {
    return {fallbackUsed: false, blocked: false, playing: false};
  }

  currentlyPlaying = true;
  if (silentKeepAliveEl && !silentKeepAliveEl.paused) {
    try {
      silentKeepAliveEl.pause();
    } catch {
      // Ignore pause errors
    }
  }
  const clampedVolume = Math.max(0.1, Math.min(2.0, volume));

  if (toneId === 'custom') {
    const record = await getCustomAlarmAudio(customAudioId).catch(() => null);
    if (gen !== playbackGeneration) {
      return {fallbackUsed: false, blocked: false, playing: false};
    }

    if (record && record.blob) {
      // 1. Play local MP3/audio blob via Web Audio API with Gain boost (up to 200%) + limiter
      const ctx = getAudioContext();
      if (ctx) {
        try {
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          const arrayBuffer = await record.blob.arrayBuffer();
          const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
          if (gen !== playbackGeneration) {
            return {fallbackUsed: false, blocked: false, playing: false};
          }

          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = audioBuffer;
          source.loop = loop;
          gain.gain.setValueAtTime(clampedVolume, ctx.currentTime);
          source.connect(gain);
          gain.connect(getMasterOutput(ctx));
          activeNodes.push(source, gain);

          if (!loop) {
            source.onended = () => {
              if (gen === playbackGeneration) {
                stopAlarmPlayback();
                onEnded?.();
              }
            };
            activePreviewEndTimer = window.setTimeout(() => {
              if (gen === playbackGeneration) {
                stopAlarmPlayback();
                onEnded?.();
              }
            }, 15000);
          }

          source.start(0);
          const blocked = ctx.state === 'suspended';
          if (blocked) {
            currentlyPlaying = false;
          }
          return {fallbackUsed: false, blocked, playing: !blocked};
        } catch {
          // Fall back to HTMLAudioElement below
        }
      }

      if (gen !== playbackGeneration) {
        return {fallbackUsed: false, blocked: false, playing: false};
      }
      try {
        const url = URL.createObjectURL(record.blob);
        const audio = new Audio(url);
        audio.volume = Math.min(1, clampedVolume);
        audio.loop = loop;
        activeAudioUrl = url;
        activeAudioEl = audio;

        if (!loop) {
          audio.onended = () => {
            if (gen === playbackGeneration) {
              stopAlarmPlayback();
              onEnded?.();
            }
          };
          activePreviewEndTimer = window.setTimeout(() => {
            if (gen === playbackGeneration) {
              stopAlarmPlayback();
              onEnded?.();
            }
          }, 15000);
        }

        await audio.play();
        if (gen !== playbackGeneration) {
          audio.pause();
          audio.currentTime = 0;
          return {fallbackUsed: false, blocked: false, playing: false};
        }
        return {fallbackUsed: false, blocked: false, playing: true};
      } catch {
        stopAlarmPlayback();
        currentlyPlaying = true;
      }
    } else if (record && record.sourceUrl) {
      // 2. Direct MP3 URL from user's own hosting
      try {
        const audio = new Audio(record.sourceUrl);
        audio.volume = Math.min(1, clampedVolume);
        audio.loop = loop;
        activeAudioEl = audio;

        if (!loop) {
          audio.onended = () => {
            if (gen === playbackGeneration) {
              stopAlarmPlayback();
              onEnded?.();
            }
          };
          activePreviewEndTimer = window.setTimeout(() => {
            if (gen === playbackGeneration) {
              stopAlarmPlayback();
              onEnded?.();
            }
          }, 15000);
        }

        await audio.play();
        if (gen !== playbackGeneration) {
          audio.pause();
          audio.currentTime = 0;
          return {fallbackUsed: false, blocked: false, playing: false};
        }
        return {fallbackUsed: false, blocked: false, playing: true};
      } catch {
        stopAlarmPlayback();
        currentlyPlaying = true;
      }
    }
  }

  const presetId: Exclude<AlarmToneId, 'custom'> =
    toneId === 'custom' ? 'sirena_fuerte' : toneId;
  const fallbackUsed = toneId === 'custom';

  const ctx = getAudioContext();
  if (loop && ctx) {
    // Pre-render melody into a looping AudioBufferSourceNode so it runs on the native
    // audio thread and keeps sounding continuously even in background tabs/locked screens.
    const loopBuffer = await getPresetLoopBuffer(presetId);
    if (gen !== playbackGeneration) {
      return {fallbackUsed: false, blocked: false, playing: false};
    }
    if (loopBuffer) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = loopBuffer;
        source.loop = true;
        gain.gain.setValueAtTime(clampedVolume, ctx.currentTime);
        source.connect(gain);
        gain.connect(getMasterOutput(ctx));
        source.start(0);
        activeNodes.push(source, gain);
        const blocked = ctx.state === 'suspended';
        if (blocked) {
          currentlyPlaying = false;
        }
        return {fallbackUsed, blocked, playing: !blocked};
      } catch {
        // Fallback to interval-based playback below
      }
    }
  }

  const phraseMs = playBuiltInPhrase(presetId, clampedVolume);
  const blocked = Boolean(ctx && ctx.state === 'suspended');
  if (blocked) {
    currentlyPlaying = false;
  }

  if (loop) {
    activeLoopTimer = window.setInterval(() => {
      playBuiltInPhrase(presetId, clampedVolume);
    }, phraseMs);
  } else {
    activePreviewEndTimer = window.setTimeout(() => {
      if (gen === playbackGeneration) {
        stopAlarmPlayback();
        onEnded?.();
      }
    }, phraseMs);
  }

  return {fallbackUsed, blocked, playing: !blocked};
}

export function getToneLabel(toneId: AlarmToneId, customAudioName?: string): string {
  if (toneId === 'custom') {
    return customAudioName?.trim() ? `Música: ${customAudioName}` : 'Música personalizada';
  }
  return ALARM_TONE_PRESETS.find((t) => t.id === toneId)?.label ?? 'Melodía suave';
}
