import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFitRecommendation,
  convertCmToFeetInches,
  convertKgToLbs,
  MEASUREMENT_MATRIX,
  SIZE_ORDER,
} from './fitCalculator';

test('unit conversions map metric to imperial accurately', () => {
  assert.deepEqual(convertCmToFeetInches(183), { feet: 6, inches: 0 });
  assert.deepEqual(convertCmToFeetInches(152), { feet: 5, inches: 0 });
  assert.equal(convertKgToLbs(75), 165);
});

test('sizing recommendation adjusts across body brackets and drape preferences', () => {
  const standardAvg = calculateFitRecommendation({
    heightCm: 182,
    weightKg: 75,
    drape: 'standard',
  });
  assert.equal(standardAvg.size, 'L');
  assert.ok(standardAvg.confidence >= 96 && standardAvg.confidence <= 99);

  const oversizedAvg = calculateFitRecommendation({
    heightCm: 182,
    weightKg: 75,
    drape: 'oversized',
  });
  assert.equal(oversizedAvg.size, 'XL');

  const fittedAvg = calculateFitRecommendation({
    heightCm: 182,
    weightKg: 75,
    drape: 'fitted',
  });
  assert.equal(fittedAvg.size, 'M');
});

test('sizing clamps cleanly at S and XXL boundaries', () => {
  const minClamp = calculateFitRecommendation({
    heightCm: 152,
    weightKg: 48,
    drape: 'fitted',
  });
  assert.equal(minClamp.size, 'S');

  const maxClamp = calculateFitRecommendation({
    heightCm: 204,
    weightKg: 120,
    drape: 'oversized',
  });
  assert.equal(maxClamp.size, 'XXL');
});

test('measurement matrix contains all 5 sizes in ascending order for every category', () => {
  for (const cat of ['tees', 'waffles', 'hoodies'] as const) {
    const rows = MEASUREMENT_MATRIX[cat];
    assert.deepEqual(
      rows.map((r) => r.size),
      [...SIZE_ORDER],
    );
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i].chestCm > rows[i - 1].chestCm);
      assert.ok(rows[i].lengthCm > rows[i - 1].lengthCm);
    }
  }
});
