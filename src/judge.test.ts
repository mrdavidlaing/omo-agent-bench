import { describe, test, expect } from 'bun:test';
import { calculateCostEfficiency } from './judge';

describe('calculateCostEfficiency', () => {
  test('calculates quality per dollar correctly', () => {
    const result = calculateCostEfficiency(0.9, 0.10);
    expect(result).toBe(9.0);
  });

  test('handles zero cost gracefully', () => {
    const result = calculateCostEfficiency(0.8, 0);
    expect(result).toBe(Infinity);
  });

  test('returns undefined when cost is undefined', () => {
    const result = calculateCostEfficiency(0.8, undefined);
    expect(result).toBeUndefined();
  });

  test('returns 0 when quality is 0', () => {
    const result = calculateCostEfficiency(0, 0.10);
    expect(result).toBe(0);
  });

  test('handles high quality and low cost', () => {
    const result = calculateCostEfficiency(1.0, 0.01);
    expect(result).toBe(100.0);
  });

  test('handles low quality and high cost', () => {
    const result = calculateCostEfficiency(0.1, 1.0);
    expect(result).toBe(0.1);
  });
});
