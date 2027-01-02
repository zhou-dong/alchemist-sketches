import { describe, expect, it } from 'vitest';
import { toSpoken } from './speech';

describe('toSpoken', () => {
  it('respells "k-th" in any case so the voice says it as a word', () => {
    expect(toSpoken('the k-th smallest value')).toBe('the kayth smallest value');
    expect(toSpoken('K-th smallest estimation')).toBe('kayth smallest estimation');
  });

  it('leaves other text alone', () => {
    expect(toSpoken('K equals 10, theta is 0.19')).toBe('K equals 10, theta is 0.19');
    expect(toSpoken('the market-thing')).toBe('the market-thing');
  });
});
