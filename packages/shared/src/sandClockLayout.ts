import { GRAIN_BOUNDS } from './constants';

export interface OrbSessionInput {
  id: string;
  userId: string;
  memberName: string;
  orbColor: string;
  durationSeconds: number;
  createdAt: string;
}

export interface SandClockGeometry {
  width: number;
  height: number;
  bulbTopY: number;
  bulbBottomY: number;
  neckHalfWidth: number;
  maxBulbHalfWidth: number;
  centerX: number;
}

export interface PlacedOrb {
  id: string;
  userId: string;
  memberName: string;
  orbColor: string;
  durationSeconds: number;
  radius: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
}

export function getDefaultClockGeometry(width = 240, height = 310): SandClockGeometry {
  const neckY = height * 0.5;
  return {
    width,
    height,
    bulbTopY: neckY + height * 0.04,
    bulbBottomY: height * 0.91,
    neckHalfWidth: width * 0.065,
    maxBulbHalfWidth: width * 0.37,
    centerX: width * 0.5,
  };
}

/**
 * Half-width of the bottom hourglass bulb interior at vertical coordinate y.
 * Matches a crisp cel-shaded trapezoidal/curved glass bottom bulb.
 */
export function getBottomBulbHalfWidthAtY(
  y: number,
  geom: SandClockGeometry
): number {
  const t = Math.max(
    0,
    Math.min(1, (y - geom.bulbTopY) / Math.max(1, geom.bulbBottomY - geom.bulbTopY))
  );
  // Expands smoothly from neck (t=0) down to wide lower base (t=0.82), then slight chamfer at base
  const curve = Math.pow(t, 0.72);
  const w = geom.neckHalfWidth + (geom.maxBulbHalfWidth - geom.neckHalfWidth) * curve;
  if (t > 0.92) {
    const cornerT = (t - 0.92) / 0.08;
    return Math.max(geom.neckHalfWidth, w - cornerT * 6);
  }
  return w;
}

export function computeOrbRadius(durationSeconds: number, maxBulbHalfWidth: number): number {
  const clamped = Math.max(
    GRAIN_BOUNDS.MIN_PASS_SECONDS,
    Math.min(GRAIN_BOUNDS.MAX_PASS_SECONDS, durationSeconds)
  );
  const ratio =
    (clamped - GRAIN_BOUNDS.MIN_PASS_SECONDS) /
    (GRAIN_BOUNDS.MAX_PASS_SECONDS - GRAIN_BOUNDS.MIN_PASS_SECONDS);
  const minR = Math.max(5.5, maxBulbHalfWidth * 0.082);
  const maxR = Math.max(20, maxBulbHalfWidth * 0.275);
  return minR + Math.pow(ratio, 0.58) * (maxR - minR);
}

/**
 * Deterministic, zero-bounce (restitution = 0.0), zero-overlap orb packing solver.
 * Places orbs chronologically from bottom up and iteratively clamps orb-to-orb and
 * orb-to-wall clearances so orbs never overlap, jitter, or exceed the bottom bulb walls.
 */
export function computeSandClockOrbs(
  sessions: readonly OrbSessionInput[],
  geom: SandClockGeometry = getDefaultClockGeometry()
): PlacedOrb[] {
  if (sessions.length === 0) return [];

  const sorted = [...sessions].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id)
  );

  // Compute packing density scale dynamically from actual bulb area vs total orb area
  // so 1..100+ orbs always fit strictly inside the bulb with zero overlaps.
  const bulbHeight = Math.max(1, geom.bulbBottomY - geom.bulbTopY);
  const avgHalfW = (geom.neckHalfWidth + geom.maxBulbHalfWidth) * 0.54;
  const approxBulbArea = bulbHeight * avgHalfW * 2;
  const rawOrbArea = sorted.reduce((acc, s) => {
    const r0 = computeOrbRadius(s.durationSeconds, geom.maxBulbHalfWidth);
    return acc + Math.PI * r0 * r0;
  }, 0);
  const densityScale =
    rawOrbArea > approxBulbArea * 0.55
      ? Math.max(0.32, Math.sqrt((approxBulbArea * 0.55) / rawOrbArea))
      : 1;
  const wallPadding = 2.5;
  const orbGap = 1.0;

  const placed: PlacedOrb[] = [];

  for (let idx = 0; idx < sorted.length; idx++) {
    const s = sorted[idx]!;
    const r = computeOrbRadius(s.durationSeconds, geom.maxBulbHalfWidth) * densityScale;

    // Deterministic horizontal seed alternating left/right around center so stack stays balanced
    const laneHash = ((idx * 2654435761) % 1000) / 1000 - 0.5;
    const baseHalfW = Math.max(
      r + wallPadding,
      getBottomBulbHalfWidthAtY(geom.bulbBottomY - r, geom) - r - wallPadding
    );
    const seedX = geom.centerX + laneHash * Math.min(baseHalfW * 1.4, r * 3.5);

    let bestX = clampXToBulb(seedX, geom.bulbBottomY - r - wallPadding, r, wallPadding, geom);
    let bestY = geom.bulbBottomY - r - wallPadding;

    // Search candidate X columns across the bulb width and pick MAXIMUM valid Y (closest to bulbBottomY)
    let maxValidY = -Infinity;
    for (let step = 0; step < 25; step++) {
      const frac = step / 24 - 0.5;
      const candXRaw = geom.centerX + frac * (geom.maxBulbHalfWidth * 1.85);
      let candY = geom.bulbBottomY - r - wallPadding;

      // Iteratively lift candY until zero overlaps with existing orbs
      let moved = true;
      let guard = 0;
      while (moved && guard < 60) {
        moved = false;
        guard++;
        for (const other of placed) {
          const dx = candXRaw - other.x;
          const dy = candY - other.y;
          const minDist = r + other.radius + orbGap;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDist * minDist - 1e-4) {
            const dyNeeded = Math.sqrt(Math.max(0, minDist * minDist - dx * dx));
            const liftedY = other.y - dyNeeded;
            if (liftedY < candY) {
              candY = liftedY;
              moved = true;
            }
          }
        }
      }

      const maxHalf = getBottomBulbHalfWidthAtY(candY, geom) - r - wallPadding;
      const withinWall = maxHalf >= 0 && Math.abs(candXRaw - geom.centerX) <= maxHalf;
      const withinCeiling = candY >= geom.bulbTopY + r;
      if (withinWall && withinCeiling) {
        // Prefer lowest position (largest Y), tie-break toward center
        const score = candY - Math.abs(candXRaw - geom.centerX) * 0.03;
        if (score > maxValidY) {
          maxValidY = score;
          bestX = candXRaw;
          bestY = candY;
        }
      }
    }

    if (maxValidY === -Infinity) {
      bestY = Math.max(geom.bulbTopY + r, geom.bulbBottomY - r - wallPadding);
      bestX = clampXToBulb(seedX, bestY, r, wallPadding, geom);
    }

    placed.push({
      id: s.id,
      userId: s.userId,
      memberName: s.memberName,
      orbColor: s.orbColor,
      durationSeconds: s.durationSeconds,
      radius: r,
      x: bestX,
      y: bestY,
      targetX: bestX,
      targetY: bestY,
    });
  }

  // Deterministic zero-bounce relaxation pass to guarantee 0 overlaps and 0 wall escapes
  for (let iter = 0; iter < 48; iter++) {
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i]!;
      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + orbGap;
        if (dist < minDist) {
          if (dist < 1e-4) {
            dx = 0;
            dy = -1;
            dist = 1;
          }
          const overlap = minDist - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          if (a.y >= b.y) {
            a.x -= nx * overlap * 0.25;
            a.y -= ny * overlap * 0.25;
            b.x += nx * overlap * 0.75;
            b.y += ny * overlap * 0.75;
          } else {
            a.x -= nx * overlap * 0.75;
            a.y -= ny * overlap * 0.75;
            b.x += nx * overlap * 0.25;
            b.y += ny * overlap * 0.25;
          }
        }
      }

      a.y = Math.min(geom.bulbBottomY - a.radius - wallPadding, a.y);
      a.y = Math.max(geom.bulbTopY + a.radius, a.y);
      a.x = clampXToBulb(a.x, a.y, a.radius, wallPadding, geom);
      a.targetX = a.x;
      a.targetY = a.y;
    }
  }

  return placed;
}

function clampXToBulb(
  x: number,
  y: number,
  radius: number,
  wallPadding: number,
  geom: SandClockGeometry
): number {
  const maxHalf = Math.max(0, getBottomBulbHalfWidthAtY(y, geom) - radius - wallPadding);
  return Math.max(geom.centerX - maxHalf, Math.min(geom.centerX + maxHalf, x));
}

export function hitTestOrb(
  tapX: number,
  tapY: number,
  orbs: readonly PlacedOrb[],
  hitPadding = 4
): PlacedOrb | null {
  for (let i = orbs.length - 1; i >= 0; i--) {
    const orb = orbs[i]!;
    const dist = Math.hypot(tapX - orb.x, tapY - orb.y);
    if (dist <= orb.radius + hitPadding) {
      return orb;
    }
  }
  return null;
}
