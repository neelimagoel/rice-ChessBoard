export const MIN_SQUARE = 1;
export const MAX_SQUARE = 64;
export const DEFAULT_GRAINS_PER_KG = 60000n;
export const KG_PER_TON = 1000n;

/**
 * Formats a BigInt with standard comma thousands separators.
 */
export function formatBigIntWithCommas(value) {
  const str = value.toString();
  return str.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Formats a BigInt scaled by 100 (2 decimal places) without floating-point coercion.
 */
function formatScaledHundredths(scaledBigInt) {
  const wholePart = scaledBigInt / 100n;
  const fracPart = (scaledBigInt % 100n).toString().padStart(2, '0');
  return `${formatBigIntWithCommas(wholePart)}.${fracPart}`;
}

/**
 * Converts a grain BigInt into the appropriate display tier:
 * - < 60,000 grains -> grains
 * - >= 60,000 grains & < 1,000 kg -> kg
 * - >= 1,000 kg -> metric tons (t)
 */
export function formatMassOrCount(grainsBigInt, grainsPerKg = DEFAULT_GRAINS_PER_KG) {
  const grainsPerTon = grainsPerKg * KG_PER_TON;
  const rawGrainsFormatted = formatBigIntWithCommas(grainsBigInt);

  if (grainsBigInt < grainsPerKg) {
    return Object.freeze({
      tier: 'GRAINS',
      unit: grainsBigInt === 1n ? 'grain' : 'grains',
      valueFormatted: rawGrainsFormatted,
      rawGrainsFormatted,
    });
  }

  if (grainsBigInt < grainsPerTon) {
    const scaledKg = (grainsBigInt * 100n) / grainsPerKg;
    return Object.freeze({
      tier: 'KG',
      unit: 'kg',
      valueFormatted: formatScaledHundredths(scaledKg),
      rawGrainsFormatted,
    });
  }

  const scaledTons = (grainsBigInt * 100n) / grainsPerTon;
  return Object.freeze({
    tier: 'TONS',
    unit: 'tons',
    valueFormatted: formatScaledHundredths(scaledTons),
    rawGrainsFormatted,
  });
}

/**
 * Detects threshold crossings and key story milestones for a given square.
 */
function detectMilestones(squareIndex, squareGrains, cumulativeGrains, grainsPerKg) {
  const grainsPerTon = grainsPerKg * KG_PER_TON;
  const prevSquareGrains = squareIndex > 1 ? 1n << BigInt(squareIndex - 2) : 0n;
  const prevCumulativeGrains = squareIndex > 1 ? (1n << BigInt(squareIndex - 1)) - 1n : 0n;

  const events = [];

  if (squareIndex === 1) {
    events.push('Story begins: 1 single grain of rice on Square 1.');
  }
  if (prevCumulativeGrains < grainsPerKg && cumulativeGrains >= grainsPerKg) {
    events.push(`Cumulative total crossed 60,000 grains — switching total to Kilograms (kg)!`);
  }
  if (prevSquareGrains < grainsPerKg && squareGrains >= grainsPerKg) {
    events.push(`Square ${squareIndex} alone holds over 60,000 grains — square readout is now in Kilograms (kg)!`);
  }
  if (prevCumulativeGrains < grainsPerTon && cumulativeGrains >= grainsPerTon) {
    events.push(`Cumulative total crossed 1,000 kg — switching total to Metric Tons!`);
  }
  if (prevSquareGrains < grainsPerTon && squareGrains >= grainsPerTon) {
    events.push(`Square ${squareIndex} alone exceeds 1,000 kg — square readout is now in Metric Tons!`);
  }
  if (squareIndex === 32) {
    events.push('Halfway across the board (Square 32): over 2.1 billion grains on this square alone.');
  }
  if (squareIndex === 64) {
    events.push('Final Square (64): Over 18.44 quintillion grains total — more rice than the world produces in centuries!');
  }

  return Object.freeze(events);
}

/**
 * Computes the complete, immutable state snapshot for square `n` (1..64).
 */
export function calculateSquareState(squareIndex, grainsPerKg = DEFAULT_GRAINS_PER_KG) {
  if (!Number.isInteger(squareIndex) || squareIndex < MIN_SQUARE || squareIndex > MAX_SQUARE) {
    throw new RangeError(`Square index must be an integer between ${MIN_SQUARE} and ${MAX_SQUARE}.`);
  }

  const exponent = squareIndex - 1;
  const squareGrains = 1n << BigInt(exponent);
  const cumulativeGrains = (1n << BigInt(squareIndex)) - 1n;

  return Object.freeze({
    squareIndex,
    exponent,
    squareGrains,
    cumulativeGrains,
    squareDisplay: formatMassOrCount(squareGrains, grainsPerKg),
    cumulativeDisplay: formatMassOrCount(cumulativeGrains, grainsPerKg),
    milestones: detectMilestones(squareIndex, squareGrains, cumulativeGrains, grainsPerKg),
  });
}
