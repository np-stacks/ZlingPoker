export const SOUND_FILES: Record<string, string> = {
  airhorn:     '/sounds/airhorn.mp3',
  applause:    '/sounds/applause.mp3',
  sadtrombone: '/sounds/sadtrombone.mp3',
  drumroll:    '/sounds/drumroll.mp3',
  winjingle:   '/sounds/money.mp3',
  fail:        '/sounds/fah.mp3',
  ding:        '/sounds/fart.mp3',
  bruh:        '/sounds/bruh.mp3',
};

export function playBuiltInSound(id: string, volume = 0.8): HTMLAudioElement | null {
  const src = SOUND_FILES[id];
  if (!src) return null;
  const audio = new Audio(src);
  audio.volume = volume;
  audio.play().catch(() => {});
  return audio;
}

export function playCheckSound(volume = 0.5) {
  const audio = new Audio('/sounds/check.mp3');
  audio.volume = volume;
  audio.play().catch(() => {});
}

export function playChimeSound(volume = 0.45) {
  const audio = new Audio('/sounds/chime.mp3');
  audio.volume = volume;
  audio.play().catch(() => {});
}

export function playCardSound(count = 1, volume = 0.55) {
  for (let i = 0; i < count; i++) {
    setTimeout(() => {
      const audio = new Audio('/sounds/card.mp3');
      audio.volume = volume;
      audio.play().catch(() => {});
    }, i * 130);
  }
}

export function playMentionSound(volume = 0.7) {
  const audio = new Audio('/sounds/mention.mp3');
  audio.volume = volume;
  audio.play().catch(() => {});
}

export function playBetSound(volume = 0.5) {
  const audio = new Audio('/sounds/bet.mp3');
  audio.volume = volume;
  audio.play().catch(() => {});
}

function getAudioCtx(): AudioContext | null {
  try {
    return new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  } catch {
    return null;
  }
}

export function playClickSound(volume = 0.25) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.035), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.006));
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.connect(gain);
  gain.connect(ctx.destination);
  src.start();
  src.onended = () => ctx.close();
}

export function playPingSound(volume = 0.35) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(900, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.18);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.35);
  osc.onended = () => ctx.close();
}
