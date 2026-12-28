export type AudioLevelCategory = 'quiet' | 'moderate' | 'strong';

const MIN_BAR = 0.08;

/**
 * Maps raw Web Audio frequency-bin magnitudes (0..255) onto a symmetrical,
 * center-weighted array of normalized bar heights (MIN_BAR..1.0) tuned to
 * the human speech frequency range.
 */
export function computeWaveformBars(
  frequencyData: ArrayLike<number>,
  barCount: number
): number[] {
  const safeCount = Math.max(0, Math.floor(barCount));
  if (safeCount === 0) return [];
  if (!frequencyData || frequencyData.length === 0) {
    return Array.from({ length: safeCount }, () => MIN_BAR);
  }

  // Focus on vocal range (~100 Hz - 5 kHz) instead of silent ultra-high bins
  const usableBins = Math.max(1, Math.floor(frequencyData.length * 0.72));
  const startBin = usableBins > 2 ? 1 : 0;
  const span = Math.max(1, usableBins - startBin);
  const half = Math.ceil(safeCount / 2);

  // Compute one half from low->high speech energy, then mirror around center
  const halfValues: number[] = [];
  for (let i = 0; i < half; i++) {
    const ratioStart = i / half;
    const ratioEnd = (i + 1) / half;
    const binStart = startBin + Math.floor(ratioStart * span);
    const binEnd = Math.min(
      frequencyData.length,
      Math.max(binStart + 1, startBin + Math.ceil(ratioEnd * span))
    );

    let sum = 0;
    let count = 0;
    for (let b = binStart; b < binEnd; b++) {
      const raw = Number(frequencyData[b]);
      if (Number.isFinite(raw) && raw > 0) {
        sum += Math.min(255, raw);
      }
      count++;
    }

    const avg = count > 0 ? sum / (count * 255) : 0;
    // Perceptual boost so normal conversational speech produces clear movement
    const boosted = Math.pow(avg, 0.72);
    // Gentle center emphasis for readability
    const centerWeight = 0.7 + 0.3 * (1 - i / Math.max(1, half - 1));
    const height = Math.min(1, Math.max(MIN_BAR, boosted * centerWeight * 1.15));
    halfValues.push(Number(height.toFixed(4)));
  }

  const out: number[] = Array.from({ length: safeCount }, () => MIN_BAR);
  const mid = (safeCount - 1) / 2;
  for (let i = 0; i < safeCount; i++) {
    const distIdx = Math.min(halfValues.length - 1, Math.floor(Math.abs(i - mid)));
    out[i] = halfValues[distIdx];
  }
  return out;
}

/**
 * Calm deterministic wave used strictly as a visual listening indicator when
 * the browser cannot attach a live microphone analyser (e.g. mic locked by OS
 * speech engine or permission denied).
 */
export function computeFallbackBars(timeSec: number, barCount: number): number[] {
  const safeCount = Math.max(0, Math.floor(barCount));
  if (safeCount === 0) return [];
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const mid = (safeCount - 1) / 2;
  const maxDist = Math.max(1, mid);

  return Array.from({ length: safeCount }, (_, i) => {
    const distNorm = Math.abs(i - mid) / maxDist;
    const envelope = Math.max(0.25, 1 - distNorm * 0.78);
    const wave =
      0.5 +
      0.32 * Math.sin(t * 4.2 - distNorm * 5.0) +
      0.18 * Math.sin(t * 2.1 + i * 0.45);
    const clamped = Math.min(0.88, Math.max(MIN_BAR, wave * envelope * 0.8));
    return Number(clamped.toFixed(4));
  });
}

/**
 * Static center-weighted profile for prefers-reduced-motion users.
 */
export function computeReducedMotionBars(level: number, barCount: number): number[] {
  const safeCount = Math.max(0, Math.floor(barCount));
  if (safeCount === 0) return [];
  const safeLevel = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
  const mid = (safeCount - 1) / 2;
  const maxDist = Math.max(1, mid);

  return Array.from({ length: safeCount }, (_, i) => {
    const distNorm = Math.abs(i - mid) / maxDist;
    const envelope = 0.4 + 0.6 * (1 - distNorm);
    const val = Math.min(1, Math.max(MIN_BAR, safeLevel * envelope));
    return Number(val.toFixed(4));
  });
}

/**
 * Classifies current normalized bar heights into a plain-language level so
 * status is never conveyed by motion or colour alone.
 */
export function classifyAudioLevel(bars: ArrayLike<number>): AudioLevelCategory {
  if (!bars || bars.length === 0) return 'quiet';
  let sum = 0;
  let valid = 0;
  for (let i = 0; i < bars.length; i++) {
    const v = Number(bars[i]);
    if (Number.isFinite(v)) {
      sum += Math.max(0, Math.min(1, v));
      valid++;
    }
  }
  const avg = valid > 0 ? sum / valid : 0;
  if (avg >= 0.5) return 'strong';
  if (avg >= 0.22) return 'moderate';
  return 'quiet';
}

export function formatAudioLevelLabel(level: AudioLevelCategory): string {
  switch (level) {
    case 'strong':
      return 'Strong';
    case 'moderate':
      return 'Speaking';
    default:
      return 'Quiet';
  }
}

/**
 * Smoothly interpolates bar heights with a fast attack and gentle release so
 * live speech activity feels fluid and readable for low-vision users.
 */
export function smoothWaveformBars(
  previous: ArrayLike<number>,
  target: ArrayLike<number>,
  attack = 0.52,
  release = 0.2
): number[] {
  const len = target ? target.length : 0;
  if (len === 0) return [];
  const safeAttack = Math.min(1, Math.max(0.01, attack));
  const safeRelease = Math.min(1, Math.max(0.01, release));

  return Array.from({ length: len }, (_, i) => {
    const t = Number(target[i]);
    const safeTarget = Number.isFinite(t) ? Math.min(1, Math.max(MIN_BAR, t)) : MIN_BAR;
    const p = i < previous.length ? Number(previous[i]) : MIN_BAR;
    const safePrev = Number.isFinite(p) ? Math.min(1, Math.max(MIN_BAR, p)) : MIN_BAR;
    const rate = safeTarget >= safePrev ? safeAttack : safeRelease;
    const next = safePrev + (safeTarget - safePrev) * rate;
    return Number(Math.min(1, Math.max(MIN_BAR, next)).toFixed(4));
  });
}

/**
 * Tracks gently decaying peak-hold caps above active frequency bars.
 */
export function updatePeakCaps(
  previousPeaks: ArrayLike<number>,
  currentBars: ArrayLike<number>,
  decay = 0.018
): number[] {
  const len = currentBars ? currentBars.length : 0;
  if (len === 0) return [];
  const safeDecay = Math.max(0, decay);

  return Array.from({ length: len }, (_, i) => {
    const curRaw = Number(currentBars[i]);
    const cur = Number.isFinite(curRaw) ? Math.min(1, Math.max(MIN_BAR, curRaw)) : MIN_BAR;
    const prevRaw = i < previousPeaks.length ? Number(previousPeaks[i]) : MIN_BAR;
    const prev = Number.isFinite(prevRaw) ? Math.min(1, Math.max(MIN_BAR, prevRaw)) : MIN_BAR;
    const next = cur >= prev ? cur : Math.max(cur, prev - safeDecay);
    return Number(next.toFixed(4));
  });
}

/**
 * Converts Web Audio byte time-domain samples (0..255, silence at 128) into a
 * normalized -1..1 array for continuous oscilloscope waveform rendering.
 */
export function computeTimeDomainWave(
  timeDomainData: ArrayLike<number>,
  pointCount: number
): number[] {
  const safeCount = Math.max(0, Math.floor(pointCount));
  if (safeCount === 0) return [];
  if (!timeDomainData || timeDomainData.length === 0) {
    return Array.from({ length: safeCount }, () => 0);
  }

  const len = timeDomainData.length;
  return Array.from({ length: safeCount }, (_, i) => {
    const idx = Math.min(len - 1, Math.floor((i / Math.max(1, safeCount - 1)) * (len - 1)));
    const raw = Number(timeDomainData[idx]);
    if (!Number.isFinite(raw)) return 0;
    const centered = (Math.min(255, Math.max(0, raw)) - 128) / 128;
    // Slight perceptual gain so conversational voice reads clearly
    const amplified = Math.max(-1, Math.min(1, centered * 1.65));
    return Number(amplified.toFixed(4));
  });
}

