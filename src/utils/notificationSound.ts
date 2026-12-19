/**
 * Shared Web Audio API Notification Alert Engine for Web & Installed Mobile PWA.
 * Unlocks automatically on the first user gesture so Breaking News & newly published
 * article chimes play reliably without browser autoplay failures.
 */

let sharedAudioCtx: AudioContext | null = null;
let lastChimeAt = 0;

function getSharedContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function unlockNotificationAudio(): void {
  try {
    const ctx = getSharedContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    // Silent 1-sample warm-up unlocks iOS/Android PWA audio output
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore autoplay restrictions
  }
}

export function playNotificationChime(urgent = false): void {
  if (typeof window === 'undefined') return;
  const nowMs = Date.now();
  if (nowMs - lastChimeAt < 1200) return; // avoid stacking chimes
  lastChimeAt = nowMs;

  try {
    // Haptic buzz on supported mobile PWAs
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(urgent ? [180, 80, 180, 80, 240] : [120, 60, 140]);
    }

    const ctx = getSharedContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number, peak = 0.22, wave: OscillatorType = 'triangle') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    if (urgent) {
      // Crisp 3-tone Breaking News alert chime
      playTone(880, 0, 0.14, 0.24, 'triangle');
      playTone(1174.66, 0.13, 0.14, 0.26, 'triangle');
      playTone(1567.98, 0.26, 0.28, 0.28, 'sine');
    } else {
      playTone(880, 0, 0.15, 0.2, 'sine');
      playTone(1174.66, 0.12, 0.22, 0.22, 'sine');
    }
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}
