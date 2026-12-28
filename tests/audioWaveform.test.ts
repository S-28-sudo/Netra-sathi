import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWaveformBars,
  computeFallbackBars,
  computeReducedMotionBars,
  computeTimeDomainWave,
  smoothWaveformBars,
  updatePeakCaps,
  classifyAudioLevel,
  formatAudioLevelLabel,
} from '../src/lib/audioWaveform.ts';

test('computeWaveformBars returns normalized symmetrical bars for speech frequencies', () => {
  const bins = new Uint8Array(64).fill(0);
  bins[2] = 220;
  bins[3] = 200;
  bins[4] = 180;
  const bars = computeWaveformBars(bins, 16);
  assert.equal(bars.length, 16);
  for (const val of bars) {
    assert.ok(val >= 0.08 && val <= 1, `bar out of range: ${val}`);
  }
  // Symmetrical left/right mirror
  assert.equal(bars[0], bars[15]);
  assert.equal(bars[7], bars[8]);
  // Center speech energy should exceed outer edge
  assert.ok(bars[7] > bars[0]);
});

test('computeWaveformBars handles empty input and zero barCount safely', () => {
  assert.deepEqual(computeWaveformBars([], 0), []);
  const flat = computeWaveformBars([], 10);
  assert.equal(flat.length, 10);
  assert.ok(flat.every((v) => v === 0.08));
});

test('computeFallbackBars stays bounded and changes over time', () => {
  const a = computeFallbackBars(0, 20);
  const b = computeFallbackBars(0.4, 20);
  assert.equal(a.length, 20);
  assert.ok(a.every((v) => v >= 0.08 && v <= 1));
  assert.notDeepEqual(a, b);
});

test('computeReducedMotionBars scales calmly from level input', () => {
  const low = computeReducedMotionBars(0.1, 12);
  const high = computeReducedMotionBars(0.9, 12);
  assert.equal(low.length, 12);
  assert.ok(high[6] > low[6]);
  assert.ok(high[6] <= 1);
});

test('classifyAudioLevel and formatAudioLevelLabel return plain-language labels', () => {
  assert.equal(classifyAudioLevel([]), 'quiet');
  assert.equal(classifyAudioLevel([0.1, 0.12, 0.09]), 'quiet');
  assert.equal(classifyAudioLevel([0.3, 0.35, 0.28]), 'moderate');
  assert.equal(classifyAudioLevel([0.7, 0.8, 0.65]), 'strong');
  assert.equal(formatAudioLevelLabel('quiet'), 'Quiet');
  assert.equal(formatAudioLevelLabel('moderate'), 'Speaking');
  assert.equal(formatAudioLevelLabel('strong'), 'Strong');
});

test('smoothWaveformBars attacks faster than it releases and stays clamped', () => {
  const attacked = smoothWaveformBars([0.1, 0.9], [0.9, 0.1], 0.5, 0.2);
  assert.equal(attacked.length, 2);
  assert.equal(attacked[0], 0.5);
  assert.equal(attacked[1], 0.74);
  assert.deepEqual(smoothWaveformBars([], []), []);
});

test('updatePeakCaps holds rising peaks and decays falling peaks gently', () => {
  const peaks = updatePeakCaps([0.2, 0.8], [0.6, 0.3], 0.05);
  assert.equal(peaks[0], 0.6);
  assert.equal(peaks[1], 0.75);
});

test('computeTimeDomainWave normalizes silence to zero and clips safely to [-1, 1]', () => {
  const silent = computeTimeDomainWave([128, 128, 128, 128], 4);
  assert.deepEqual(silent, [0, 0, 0, 0]);
  const loud = computeTimeDomainWave([0, 255, 128], 3);
  assert.equal(loud[0], -1);
  assert.equal(loud[1], 1);
  assert.equal(loud[2], 0);
  assert.deepEqual(computeTimeDomainWave([], 0), []);
});
