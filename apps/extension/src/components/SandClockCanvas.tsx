import {
  GRAIN_COLORS,
  GRAIN_TIMING,
  computeSandClockOrbs,
  formatExactDuration,
  getDefaultClockGeometry,
  hitTestOrb,
  type OrbSessionInput,
  type PlacedOrb,
} from '@grain/shared';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

interface SandClockCanvasProps {
  remainingSeconds: number;
  capSeconds: number;
  sandColor?: string;
  sessions: readonly OrbSessionInput[];
  isPassActive?: boolean;
  interactive?: boolean;
  holdDurationMs?: number;
  previewDrainRatio?: number; // 0..1 optional animation ratio for UnlockPassSheet
  width?: number;
  height?: number;
  onUnlockReady?: () => void;
  onHoldStateChange?: (holding: boolean, remainingHoldSec: number) => void;
  onBlockedTap?: () => void;
}

export function SandClockCanvas({
  remainingSeconds,
  capSeconds,
  sandColor = GRAIN_COLORS.tangerine,
  sessions,
  isPassActive = false,
  interactive = false,
  holdDurationMs = GRAIN_TIMING.holdUnlockMs,
  previewDrainRatio,
  width = 216,
  height = 276,
  onUnlockReady,
  onHoldStateChange,
  onBlockedTap,
}: SandClockCanvasProps) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const geom = useMemo(() => getDefaultClockGeometry(width, height), [width, height]);
  const placedOrbs = useMemo(() => computeSandClockOrbs(sessions, geom), [sessions, geom]);

  const [selectedOrb, setSelectedOrb] = useState<PlacedOrb | null>(null);
  const [rippleProgress, setRippleProgress] = useState<number>(0);
  const [holdProgress, setHoldProgress] = useState<number>(0);
  const [isHolding, setIsHolding] = useState(false);
  const [earlyShake, setEarlyShake] = useState(false);
  const [showEarlySticker, setShowEarlySticker] = useState(false);
  const [showUnlockFlash, setShowUnlockFlash] = useState(false);
  const [streamTick, setStreamTick] = useState(0);

  const holdStartRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const holdCompletedRef = useRef<boolean>(false);
  const lastHapticSecRef = useRef<number>(0);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Falling stream animation tick when pass is active or previewing drain
  useEffect(() => {
    if ((!isPassActive && previewDrainRatio === undefined) || prefersReducedMotion) {
      return;
    }
    let raf = 0;
    const loop = (t: number) => {
      setStreamTick((t % 1000) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isPassActive, previewDrainRatio, prefersReducedMotion]);

  // Trigger 160ms sand-surface ripple on quick tap
  const triggerTapRipple = useCallback(() => {
    if (prefersReducedMotion) return;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / GRAIN_TIMING.clockRippleMs);
      setRippleProgress(p);
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        setRippleProgress(0);
      }
    };
    requestAnimationFrame(step);
  }, [prefersReducedMotion]);

  const cancelHoldRaf = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
  };

  useEffect(() => () => cancelHoldRaf(), []);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * width,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    pointerDownPosRef.current = pt;

    // Check if user tapped an orb first
    const hit = hitTestOrb(pt.x, pt.y, placedOrbs, 5);
    if (hit) {
      setSelectedOrb((prev) => (prev?.id === hit.id ? null : hit));
      return;
    }
    setSelectedOrb(null);

    if (!interactive) {
      triggerTapRipple();
      onBlockedTap?.();
      return;
    }

    e.currentTarget.setPointerCapture?.(e.pointerId);
    holdCompletedRef.current = false;
    holdStartRef.current = performance.now();
    lastHapticSecRef.current = 0;
    setIsHolding(true);
    setShowEarlySticker(false);
    setEarlyShake(false);
    onHoldStateChange?.(true, holdDurationMs / 1000);

    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const progress = Math.min(1, elapsed / holdDurationMs);
      setHoldProgress(progress);
      const remainingHold = Math.max(0, (holdDurationMs - elapsed) / 1000);
      onHoldStateChange?.(true, remainingHold);

      const secFloor = Math.floor(elapsed / GRAIN_TIMING.holdHapticIntervalMs);
      if (secFloor > lastHapticSecRef.current) {
        lastHapticSecRef.current = secFloor;
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(14);
        }
      }

      if (progress >= 1) {
        holdCompletedRef.current = true;
        holdStartRef.current = null;
        setIsHolding(false);
        onHoldStateChange?.(false, 0);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(45);
        }
        setShowUnlockFlash(true);
        window.setTimeout(() => {
          setShowUnlockFlash(false);
          setHoldProgress(0);
          onUnlockReady?.();
        }, GRAIN_TIMING.unlockFlashMs);
        return;
      }

      holdRafRef.current = requestAnimationFrame(tick);
    };

    holdRafRef.current = requestAnimationFrame(tick);
  };

  const handlePointerEnd = () => {
    if (!isHolding || holdCompletedRef.current) return;
    cancelHoldRaf();
    const elapsed = holdStartRef.current ? performance.now() - holdStartRef.current : 0;
    holdStartRef.current = null;
    setIsHolding(false);
    onHoldStateChange?.(false, 0);

    // Quick tap (< 260ms): trigger playful 160ms sand-surface ripple without error shake
    if (elapsed < 260) {
      setHoldProgress(0);
      triggerTapRipple();
      return;
    }

    // Early release (< 10.0s): 120ms snap-back + +/-4px shake + tilted "HOLD FULL 10s" sticker
    setEarlyShake(true);
    setShowEarlySticker(true);
    const startSnap = performance.now();
    const fromProgress = holdProgress;
    const snap = (now: number) => {
      const t = Math.min(1, (now - startSnap) / GRAIN_TIMING.holdEarlySnapBackMs);
      setHoldProgress(fromProgress * (1 - t));
      if (t < 1) {
        requestAnimationFrame(snap);
      } else {
        setHoldProgress(0);
      }
    };
    requestAnimationFrame(snap);
    window.setTimeout(() => setEarlyShake(false), 260);
    window.setTimeout(() => setShowEarlySticker(false), 1600);
  };

  // Hourglass coordinates matching SandClockGeometry
  const capH = 12;
  const topCapY = height * 0.05;
  const botCapY = geom.bulbBottomY;
  const topBulbTopY = topCapY + capH;
  const neckY = height * 0.5;
  const topWidthHalf = geom.maxBulbHalfWidth;
  const neckHalf = geom.neckHalfWidth;
  const cx = geom.centerX;

  // Perimeter path for glass outline & clockwise hold-progress sweep (starts top-center)
  const glassOutlinePath = [
    `M ${cx} ${topBulbTopY}`,
    `L ${cx + topWidthHalf} ${topBulbTopY}`,
    `C ${cx + topWidthHalf} ${topBulbTopY + (neckY - topBulbTopY) * 0.45}, ${cx + neckHalf + 6} ${neckY - 22}, ${cx + neckHalf} ${neckY}`,
    `C ${cx + neckHalf + 6} ${geom.bulbTopY + 14}, ${cx + topWidthHalf} ${geom.bulbBottomY - 38}, ${cx + topWidthHalf} ${geom.bulbBottomY - 12}`,
    `Q ${cx + topWidthHalf} ${geom.bulbBottomY}, ${cx + topWidthHalf - 10} ${geom.bulbBottomY}`,
    `L ${cx - topWidthHalf + 10} ${geom.bulbBottomY}`,
    `Q ${cx - topWidthHalf} ${geom.bulbBottomY}, ${cx - topWidthHalf} ${geom.bulbBottomY - 12}`,
    `C ${cx - topWidthHalf} ${geom.bulbBottomY - 38}, ${cx - neckHalf - 6} ${geom.bulbTopY + 14}, ${cx - neckHalf} ${neckY}`,
    `C ${cx - neckHalf - 6} ${neckY - 22}, ${cx - topWidthHalf} ${topBulbTopY + (neckY - topBulbTopY) * 0.45}, ${cx - topWidthHalf} ${topBulbTopY}`,
    'Z',
  ].join(' ');

  // Top bulb interior clip path
  const topBulbClipPath = [
    `M ${cx - topWidthHalf + 2} ${topBulbTopY + 1}`,
    `L ${cx + topWidthHalf - 2} ${topBulbTopY + 1}`,
    `C ${cx + topWidthHalf - 2} ${topBulbTopY + (neckY - topBulbTopY) * 0.45}, ${cx + neckHalf + 4} ${neckY - 22}, ${cx + neckHalf - 1} ${neckY}`,
    `L ${cx - neckHalf + 1} ${neckY}`,
    `C ${cx - neckHalf - 4} ${neckY - 22}, ${cx - topWidthHalf + 2} ${topBulbTopY + (neckY - topBulbTopY) * 0.45}, ${cx - topWidthHalf + 2} ${topBulbTopY + 1}`,
    'Z',
  ].join(' ');

  const rawRatio = capSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / capSeconds)) : 0;
  const effectiveRatio =
    previewDrainRatio !== undefined ? Math.max(0, Math.min(1, rawRatio * (1 - previewDrainRatio))) : rawRatio;

  // Meniscus height & ripple wave
  const topSandHeight = (neckY - topBulbTopY - 4) * effectiveRatio;
  const rippleDip = rippleProgress > 0 ? Math.sin(rippleProgress * Math.PI) * 5.5 : 0;
  const holdDip = isHolding ? Math.sin(holdProgress * Math.PI * 18) * 1.4 : 0;
  const sandSurfaceY = neckY - topSandHeight + rippleDip * 0.4;

  // Approximate glass outline path length for SVG dashoffset clockwise sweep
  const pathRef = useRef<SVGPathElement | null>(null);
  const [outlineLen, setOutlineLen] = useState(760);
  useEffect(() => {
    if (pathRef.current) {
      setOutlineLen(pathRef.current.getTotalLength());
    }
  }, [width, height]);

  const showStream = isPassActive || (previewDrainRatio !== undefined && previewDrainRatio > 0);

  return (
    <div
      className={earlyShake ? 'grain-shake' : undefined}
      style={{
        position: 'relative',
        width,
        height,
        margin: '0 auto',
        userSelect: 'none',
        touchAction: 'none',
      }}
    >
      {/* Early Release Sticker Nudge */}
      {showEarlySticker && (
        <div
          className="grain-tilted-sticker"
          style={{
            position: 'absolute',
            top: 4,
            right: -6,
            backgroundColor: GRAIN_COLORS.marigold,
            zIndex: 10,
            pointerEvents: 'none',
          }}
        >
          HOLD FULL 10s
        </div>
      )}

      {/* 10.0s Unlock Ready Flash */}
      {showUnlockFlash && (
        <div
          className="grain-tilted-sticker"
          style={{
            position: 'absolute',
            top: height * 0.4,
            left: '50%',
            transform: 'translate(-50%, -50%) rotate(-4deg)',
            backgroundColor: GRAIN_COLORS.acidSky,
            fontSize: 16,
            padding: '6px 14px',
            zIndex: 12,
            pointerEvents: 'none',
          }}
        >
          UNLOCK READY
        </div>
      )}

      {/* Tap-to-inspect Orb Tooltip ([Member Name] • [Duration] only) */}
      {selectedOrb && (
        <div
          role="tooltip"
          onClick={() => setSelectedOrb(null)}
          style={{
            position: 'absolute',
            left: Math.max(8, Math.min(width - 140, selectedOrb.x - 66)),
            top: Math.max(6, selectedOrb.y - selectedOrb.radius - 36),
            background: GRAIN_COLORS.surfaceIvory,
            border: `2px solid ${GRAIN_COLORS.ink}`,
            boxShadow: `3px 3px 0px ${GRAIN_COLORS.ink}`,
            borderRadius: 9999,
            padding: '4px 10px',
            fontSize: 11,
            fontWeight: 800,
            color: GRAIN_COLORS.ink,
            whiteSpace: 'nowrap',
            zIndex: 15,
            cursor: 'pointer',
          }}
        >
          {selectedOrb.memberName} • {formatExactDuration(selectedOrb.durationSeconds)}
        </div>
      )}

      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          overflow: 'visible',
          cursor: interactive ? 'pointer' : 'default',
          transform: isHolding ? 'translateY(2px)' : 'translateY(0)',
          transition: 'transform 90ms ease-out',
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <defs>
          <clipPath id={`top-bulb-${uid}`}>
            <path d={topBulbClipPath} />
          </clipPath>
          <linearGradient id={`hold-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={GRAIN_COLORS.tangerine} />
            <stop offset="100%" stopColor={GRAIN_COLORS.acidSky} />
          </linearGradient>
          <pattern
            id={`stipple-${uid}`}
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="3" r="0.8" fill={GRAIN_COLORS.ink} fillOpacity="0.24" />
            <circle cx="7" cy="8" r="0.9" fill={GRAIN_COLORS.ink} fillOpacity="0.18" />
            <circle cx="5" cy="2" r="0.6" fill={GRAIN_COLORS.ink} fillOpacity="0.2" />
          </pattern>
        </defs>

        {/* Base 2px hard-offset shadow beneath hourglass base (collapses on hold) */}
        <rect
          x={cx - topWidthHalf - 8 + (isHolding ? 0 : 2)}
          y={botCapY + (isHolding ? 0 : 2)}
          width={(topWidthHalf + 8) * 2}
          height={capH}
          rx={5}
          fill={GRAIN_COLORS.ink}
          opacity={isHolding ? 0 : 0.95}
        />

        {/* Glass Body Fill */}
        <path
          d={glassOutlinePath}
          fill={GRAIN_COLORS.glassBlue}
          stroke={GRAIN_COLORS.ink}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />

        {/* Top Bulb Living Curved Sand + Fine Stipple Grain */}
        {effectiveRatio > 0.005 && (
          <g clipPath={`url(#top-bulb-${uid})`}>
            <path
              d={`
                M ${cx - topWidthHalf - 4} ${sandSurfaceY - 3 + holdDip}
                Q ${cx - topWidthHalf * 0.45} ${sandSurfaceY + 5 + rippleDip}, ${cx} ${sandSurfaceY + rippleDip * 0.6}
                Q ${cx + topWidthHalf * 0.45} ${sandSurfaceY - 5 - rippleDip * 0.4}, ${cx + topWidthHalf + 4} ${sandSurfaceY + 2 - holdDip}
                L ${cx + topWidthHalf + 4} ${neckY + 4}
                L ${cx - topWidthHalf - 4} ${neckY + 4}
                Z
              `}
              fill={sandColor}
            />
            {/* Stipple grain concentration near lower funnel/neck */}
            <path
              d={`
                M ${cx - topWidthHalf} ${Math.max(sandSurfaceY, neckY - 44)}
                L ${cx + topWidthHalf} ${Math.max(sandSurfaceY, neckY - 44)}
                L ${cx + topWidthHalf} ${neckY + 2}
                L ${cx - topWidthHalf} ${neckY + 2}
                Z
              `}
              fill={`url(#stipple-${uid})`}
            />
          </g>
        )}

        {/* Steady Falling Sand Stream while any pass is active */}
        {showStream && (
          <g>
            <line
              x1={cx}
              y1={neckY - 2}
              x2={cx}
              y2={geom.bulbBottomY - 12}
              stroke={sandColor}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            {[0, 0.25, 0.5, 0.75].map((offset, i) => {
              const frac = (streamTick + offset) % 1;
              const py = neckY + 4 + frac * (geom.bulbBottomY - neckY - 20);
              return (
                <circle
                  key={i}
                  cx={cx + (i % 2 === 0 ? -1.5 : 1.5)}
                  cy={py}
                  r={1.3}
                  fill={sandColor}
                />
              );
            })}
          </g>
        )}

        {/* Zero-Overlap, Zero-Bounce Stacked Cel-Shaded Orbs in Bottom Bulb */}
        {placedOrbs.map((orb) => {
          const isSelected = selectedOrb?.id === orb.id;
          return (
            <g key={orb.id}>
              <circle
                cx={orb.x}
                cy={orb.y}
                r={orb.radius}
                fill={orb.orbColor}
                stroke={GRAIN_COLORS.ink}
                strokeWidth={isSelected ? 2.8 : 2}
              />
              {/* Crisp white specular dot */}
              <circle
                cx={orb.x - orb.radius * 0.34}
                cy={orb.y - orb.radius * 0.34}
                r={Math.max(1.4, orb.radius * 0.2)}
                fill={GRAIN_COLORS.white}
              />
            </g>
          );
        })}

        {/* Crisp Glass Specular Arc Highlights */}
        <path
          d={`M ${cx - topWidthHalf + 11} ${topBulbTopY + 12} Q ${cx - topWidthHalf + 16} ${topBulbTopY + 38}, ${cx - neckHalf - 9} ${neckY - 16}`}
          fill="none"
          stroke={GRAIN_COLORS.white}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.75}
        />
        <path
          d={`M ${cx - topWidthHalf + 13} ${geom.bulbBottomY - 22} Q ${cx - topWidthHalf + 12} ${geom.bulbBottomY - 48}, ${cx - neckHalf - 10} ${geom.bulbTopY + 18}`}
          fill="none"
          stroke={GRAIN_COLORS.white}
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.7}
        />

        {/* Reference glass outline + Clockwise 10s Hold Progress Sweep along own 2.5px outline */}
        <path
          ref={pathRef}
          d={glassOutlinePath}
          fill="none"
          stroke={GRAIN_COLORS.ink}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        {holdProgress > 0 && (
          <path
            d={glassOutlinePath}
            fill="none"
            stroke={`url(#hold-grad-${uid})`}
            strokeWidth={4.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={outlineLen}
            strokeDashoffset={outlineLen * (1 - holdProgress)}
          />
        )}

        {/* Top & Bottom Hourglass Caps */}
        <rect
          x={cx - topWidthHalf - 8}
          y={topCapY}
          width={(topWidthHalf + 8) * 2}
          height={capH}
          rx={5}
          fill={GRAIN_COLORS.ink}
        />
        <rect
          x={cx - topWidthHalf - 8}
          y={botCapY}
          width={(topWidthHalf + 8) * 2}
          height={capH}
          rx={5}
          fill={GRAIN_COLORS.ink}
        />
      </svg>
    </div>
  );
}
