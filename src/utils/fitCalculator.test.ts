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

test('sizing clamps cleanly at S, XL (waffles/hoodies), and XXL (tees) boundaries', () => {
  const minClamp = calculateFitRecommendation({
    heightCm: 152,
    weightKg: 48,
    drape: 'fitted',
  });
  assert.equal(minClamp.size, 'S');

  const maxTeeClamp = calculateFitRecommendation({
    heightCm: 204,
    weightKg: 120,
    drape: 'oversized',
    category: 'tees',
  });
  assert.equal(maxTeeClamp.size, 'XXL');

  const maxWaffleClamp = calculateFitRecommendation({
    heightCm: 204,
    weightKg: 120,
    drape: 'oversized',
    category: 'waffles',
  });
  assert.equal(maxWaffleClamp.size, 'XL');

  const maxHoodieClamp = calculateFitRecommendation({
    heightCm: 204,
    weightKg: 120,
    drape: 'oversized',
    category: 'hoodies',
  });
  assert.equal(maxHoodieClamp.size, 'XL');
});

test('measurement matrix contains S-XXL for tees and S-XL for waffles and hoodies in ascending order', () => {
  assert.deepEqual(
    MEASUREMENT_MATRIX.tees.map((r) => r.size),
    [...SIZE_ORDER],
  );
  for (const cat of ['waffles', 'hoodies'] as const) {
    assert.deepEqual(
      MEASUREMENT_MATRIX[cat].map((r) => r.size),
      ['S', 'M', 'L', 'XL'],
    );
  }
  for (const cat of ['tees', 'waffles', 'hoodies'] as const) {
    const rows = MEASUREMENT_MATRIX[cat];
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i].chestCm > rows[i - 1].chestCm);
      assert.ok(rows[i].lengthCm > rows[i - 1].lengthCm);
    }
  }
});
