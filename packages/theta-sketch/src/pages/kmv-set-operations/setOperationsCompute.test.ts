import { describe, expect, it } from 'vitest';
import { computeDifference, computeIntersection, computeUnion, type SketchData } from './setOperationsCompute';
import { buildRandomSketchPair } from './setOperationsRandomData';

const sketch = (values: number[], theta?: number, k = values.length): SketchData => ({
    values,
    theta: theta ?? (values.length >= k ? values[k - 1] : 1),
});

describe('computeUnion', () => {
    it('merges, dedupes and keeps the K smallest; theta is the K-th value', () => {
        const a = sketch([0.1, 0.3, 0.5]);
        const b = sketch([0.2, 0.3, 0.6]);
        const u = computeUnion(a, b, 3);
        expect(u.values).toEqual([0.1, 0.2, 0.3]);
        expect(u.theta).toBe(0.3);
        expect(u.estimated).toBeCloseTo(3 / 0.3 - 1);
    });

    it('is exact when fewer than K distinct values exist', () => {
        const u = computeUnion(sketch([0.1, 0.2], 1), sketch([0.2, 0.4], 1), 5);
        expect(u.values).toEqual([0.1, 0.2, 0.4]);
        expect(u.theta).toBe(1);
        expect(u.estimated).toBe(3);
    });

    it('handles two empty sketches', () => {
        const u = computeUnion(sketch([], 1), sketch([], 1), 3);
        expect(u).toEqual({ values: [], theta: 1, estimated: 0 });
    });
});

describe('computeIntersection', () => {
    it('uses theta = min(thetaA, thetaB) and counts shared values below it', () => {
        const a = sketch([0.1, 0.2, 0.4]); // theta 0.4
        const b = sketch([0.1, 0.3, 0.5]); // theta 0.5
        const r = computeIntersection(a, b);
        expect(r.theta).toBe(0.4);
        expect(r.values).toEqual([0.1]);
        expect(r.estimated).toBeCloseTo(1 / 0.4);
    });

    it('returns an empty result when nothing overlaps', () => {
        const r = computeIntersection(sketch([0.1, 0.2]), sketch([0.3, 0.4]));
        expect(r.values).toEqual([]);
        expect(r.estimated).toBe(0);
    });

    it('excludes values equal to theta', () => {
        const r = computeIntersection(sketch([0.1, 0.2]), sketch([0.2, 0.3]));
        expect(r.theta).toBe(0.2);
        expect(r.values).toEqual([]);
    });
});

describe('computeDifference', () => {
    it('keeps values of A below theta that are not in B', () => {
        const a = sketch([0.1, 0.2, 0.4]);
        const b = sketch([0.1, 0.3, 0.5]);
        const r = computeDifference(a, b);
        expect(r.theta).toBe(0.4);
        expect(r.values).toEqual([0.2]);
        expect(r.estimated).toBeCloseTo(1 / 0.4);
    });

    it('A minus A is empty', () => {
        const a = sketch([0.1, 0.2, 0.4]);
        expect(computeDifference(a, a).values).toEqual([]);
    });
});

describe('buildRandomSketchPair', () => {
    it('is deterministic for a given seed', () => {
        expect(buildRandomSketchPair(10, 15, 20, 0)).toEqual(buildRandomSketchPair(10, 15, 20, 0));
    });

    it('produces sorted sketches of at most K values with theta the K-th value', () => {
        const { sketchA, sketchB } = buildRandomSketchPair(10, 15, 20, 3);
        for (const s of [sketchA, sketchB]) {
            expect(s.values).toHaveLength(10);
            expect([...s.values].sort((x, y) => x - y)).toEqual(s.values);
            expect(s.theta).toBe(s.values[9]);
        }
    });

    it('uses theta = 1 when the stream is smaller than K', () => {
        const { sketchA } = buildRandomSketchPair(10, 5, 20, 0);
        expect(sketchA.values).toHaveLength(5);
        expect(sketchA.theta).toBe(1);
    });
});
