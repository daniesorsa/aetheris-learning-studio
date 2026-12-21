import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VENUE_PRESETS,
  calculateDelayAlignmentMs,
  calculateHaasTargetMs,
  computeBiquadMagnitudeDb,
  computeCompositeEqResponseDb,
  computeCompressorTransfer,
  computeListenerAcousticResponse,
  computeWaveFieldSample,
  createDefaultStageElements,
  inverseSquareGain,
} from './acousticsMath';

test('calculateDelayAlignmentMs computes exact acoustic propagation time at 343 m/s', () => {
  // 17.15 m / 343 m/s = 0.05 s = 50.0 ms
  const ms = calculateDelayAlignmentMs({ x: 5, y: 6 }, { x: 5, y: 23.15 });
  assert.equal(ms, 50);

  const haas = calculateHaasTargetMs(ms, 10);
  assert.equal(haas, 60);
});

test('inverseSquareGain halves amplitude (-6 dB) when distance doubles', () => {
  const g4 = inverseSquareGain(4, 2);
  const g8 = inverseSquareGain(8, 2);
  assert.equal(g4, 0.5);
  assert.equal(g8, 0.25);
});

test('cardioid/end-fire subwoofer array attenuates energy behind stage compared to front', () => {
  const venue = VENUE_PRESETS.outdoor;
  const elements = createDefaultStageElements(venue);
  const cx = venue.widthM / 2;

  const frontSample = computeWaveFieldSample(
    cx,
    venue.stageDepthM + 8,
    elements,
    venue,
    'cardioid_endfire',
    63,
    0
  );
  const rearStageSample = computeWaveFieldSample(
    cx,
    venue.stageDepthM - 4,
    elements,
    venue,
    'cardioid_endfire',
    63,
    0
  );

  assert.ok(
    frontSample.splDb > rearStageSample.splDb + 5,
    `Expected front SPL (${frontSample.splDb} dB) to be >5 dB louder than behind stage (${rearStageSample.splDb} dB)`
  );
});

test('listener acoustic response detects early echo vs aligned Haas window', () => {
  const venue = VENUE_PRESETS.theater;
  const elements = createDefaultStageElements(venue);

  // With 0 ms delay on towers, listener behind towers hears tower BEFORE mains
  const unaligned = computeListenerAcousticResponse(elements, venue, 'lr', 0, 10);
  assert.equal(unaligned.delayStatus, 'echo_early');
  assert.ok(unaligned.arrivalDeltaMs < -10);

  // Align to recommended delay + 10ms Haas
  const aligned = computeListenerAcousticResponse(
    elements,
    venue,
    'lr',
    unaligned.recommendedHaasMs,
    10
  );
  assert.equal(aligned.delayStatus, 'haas');
  assert.ok(aligned.arrivalDeltaMs > 4 && aligned.arrivalDeltaMs <= 18);
});

test('biquad EQ response accurately boosts peaking band and rolls off HPF', () => {
  const hpfAtten = computeBiquadMagnitudeDb('highpass', 30, 120, 0, 0.707);
  assert.ok(hpfAtten < -18, `Expected 30 Hz below 120 Hz HPF to be < -18 dB, got ${hpfAtten}`);

  const peakBoost = computeBiquadMagnitudeDb('peaking', 3000, 3000, 6, 1.5);
  assert.ok(Math.abs(peakBoost - 6) < 0.15, `Expected ~+6 dB at center freq, got ${peakBoost}`);

  const composite = computeCompositeEqResponseDb(3000, true, 100, true, [
    { id: 'b3', label: 'Mid', type: 'peaking', freq: 3000, gain: 6, q: 1.5 },
  ]);
  assert.ok(Math.abs(composite - 6) < 0.25);
});

test('compressor transfer curve respects threshold, ratio, and makeup gain', () => {
  // Below threshold (-18 dB): no gain reduction
  const below = computeCompressorTransfer(-24, -18, 4, 3, true);
  assert.equal(below.gainReductionDb, 0);
  assert.equal(below.outputDb, -21);

  // 12 dB above threshold at 4:1 ratio -> compressed to 3 dB above threshold (9 dB GR)
  const above = computeCompressorTransfer(-6, -18, 4, 0, true);
  assert.equal(above.gainReductionDb, 9);
  assert.equal(above.outputDb, -15);
});
