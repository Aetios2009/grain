import { describe, expect, it } from 'vitest';
import {
  computeOrbRadius,
  computeSandClockOrbs,
  getBottomBulbHalfWidthAtY,
  getDefaultClockGeometry,
  hitTestOrb,
  type OrbSessionInput,
} from '../src/sandClockLayout';

function makeSessions(count: number): OrbSessionInput[] {
  const colors = ['#00C2FF', '#FF5C00', '#10B981', '#F59E0B'];
  return Array.from({ length: count }, (_, i) => ({
    id: `orb-${i}`,
    userId: `user-${i % 4}`,
    memberName: ['Maya', 'Leo', 'Sam', 'Ari'][i % 4]!,
    orbColor: colors[i % colors.length]!,
    durationSeconds: 60 + ((i * 197) % 1140),
    createdAt: new Date(Date.UTC(2026, 11, 1, 10, i, 0)).toISOString(),
  }));
}

describe('deterministic zero-bounce, zero-overlap sandClockLayout', () => {
  it('places 1..60 session orbs inside the bottom bulb with zero overlaps and zero out-of-bounds', () => {
    const geom = getDefaultClockGeometry(240, 310);

    for (const count of [1, 5, 18, 40, 60]) {
      const placed = computeSandClockOrbs(makeSessions(count), geom);
      expect(placed).toHaveLength(count);

      for (let i = 0; i < placed.length; i++) {
        const a = placed[i]!;
        expect(a.y + a.radius).toBeLessThanOrEqual(geom.bulbBottomY + 0.01);
        expect(a.y - a.radius).toBeGreaterThanOrEqual(geom.bulbTopY - 0.01);
        const halfW = getBottomBulbHalfWidthAtY(a.y, geom);
        expect(Math.abs(a.x - geom.centerX) + a.radius).toBeLessThanOrEqual(halfW + 0.01);

        for (let j = i + 1; j < placed.length; j++) {
          const b = placed[j]!;
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          expect(dist).toBeGreaterThanOrEqual(a.radius + b.radius - 0.05);
        }
      }
    }
  });

  it('produces identical coordinates on repeated calls and resolves tap hit-testing', () => {
    const geom = getDefaultClockGeometry();
    const sessions = makeSessions(12);
    const first = computeSandClockOrbs(sessions, geom);
    const second = computeSandClockOrbs(sessions, geom);
    expect(first).toEqual(second);

    const target = first[5]!;
    const hit = hitTestOrb(target.x + 1, target.y - 1, first);
    expect(hit?.id).toBe(target.id);
    expect(hitTestOrb(0, 0, first)).toBeNull();
  });

  it('scales orb radii proportionally with session duration', () => {
    const halfW = getDefaultClockGeometry(232, 286).maxBulbHalfWidth;
    const r1m = computeOrbRadius(60, halfW);
    const r5m = computeOrbRadius(300, halfW);
    const r16m = computeOrbRadius(960, halfW);
    const r20m = computeOrbRadius(1200, halfW);
    expect(r1m).toBeLessThan(r5m);
    expect(r5m).toBeLessThan(r16m);
    expect(r16m).toBeLessThan(r20m);
    expect(r20m / r1m).toBeGreaterThan(2.5);
  });
});
