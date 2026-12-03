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
  previewDrainRatio?: number;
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
  width = 252,
  height = 330,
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

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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

  useEffect(() => {
    if (!selectedOrb) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedOrb(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedOrb]);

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

    const hit = hitTestOrb(pt.x, pt.y, placedOrbs, 6);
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

    if (elapsed < 260) {
      setHoldProgress(0);
      triggerTapRipple();
      return;
    }

    setEarlyShake(!prefersReducedMotion);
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

  // Hero Hourglass proportions matching mockup
  const capH = Math.max(11, Math.round(height * 0.056));
  const topCapY = height * 0.035;
  const botCapY = geom.bulbBottomY;
  const topBulbTopY = topCapY + capH;
  const neckY = height * 0.495;
  const topWidthHalf = geom.maxBulbHalfWidth;
  const neckHalf = geom.neckHalfWidth;
  const cx = geom.centerX;
  const capOverhang = Math.max(9, width * 0.055);
  const strokeW = width >= 180 ? 3.5 : 2.5;

  const glassOutlinePath = [
    `M ${cx} ${topBulbTopY}`,
    `L ${cx + topWidthHalf} ${topBulbTopY}`,
    `C ${cx + topWidthHalf} ${topBulbTopY + (neckY - topBulbTopY) * 0.48}, ${cx + neckHalf + 8} ${neckY - 24}, ${cx + neckHalf} ${neckY}`,
    `C ${cx + neckHalf + 8} ${geom.bulbTopY + 14}, ${cx + topWidthHalf} ${geom.bulbBottomY - 40}, ${cx + topWidthHalf} ${geom.bulbBottomY - 12}`,
    `Q ${cx + topWidthHalf} ${geom.bulbBottomY}, ${cx + topWidthHalf - 10} ${geom.bulbBottomY}`,
    `L ${cx - topWidthHalf + 10} ${geom.bulbBottomY}`,
    `Q ${cx - topWidthHalf} ${geom.bulbBottomY}, ${cx - topWidthHalf} ${geom.bulbBottomY - 12}`,
    `C ${cx - topWidthHalf} ${geom.bulbBottomY - 40}, ${cx - neckHalf - 8} ${geom.bulbTopY + 14}, ${cx - neckHalf} ${neckY}`,
    `C ${cx - neckHalf - 8} ${neckY - 24}, ${cx - topWidthHalf} ${topBulbTopY + (neckY - topBulbTopY) * 0.48}, ${cx - topWidthHalf} ${topBulbTopY}`,
    'Z',
  ].join(' ');

  const topBulbClipPath = [
    `M ${cx - topWidthHalf + 1} ${topBulbTopY}`,
    `L ${cx + topWidthHalf - 1} ${topBulbTopY}`,
    `C ${cx + topWidthHalf - 1} ${topBulbTopY + (neckY - topBulbTopY) * 0.48}, ${cx + neckHalf + 6} ${neckY - 24}, ${cx + neckHalf} ${neckY}`,
    `L ${cx - neckHalf} ${neckY}`,
    `C ${cx - neckHalf - 6} ${neckY - 24}, ${cx - topWidthHalf + 1} ${topBulbTopY + (neckY - topBulbTopY) * 0.48}, ${cx - topWidthHalf + 1} ${topBulbTopY}`,
    'Z',
  ].join(' ');

  const bottomBulbClipPath = [
    `M ${cx - neckHalf} ${neckY}`,
    `L ${cx + neckHalf} ${neckY}`,
    `C ${cx + neckHalf + 8} ${geom.bulbTopY + 14}, ${cx + topWidthHalf - 1} ${geom.bulbBottomY - 40}, ${cx + topWidthHalf - 1} ${geom.bulbBottomY - 12}`,
    `Q ${cx + topWidthHalf - 1} ${geom.bulbBottomY - 1}, ${cx + topWidthHalf - 10} ${geom.bulbBottomY - 1}`,
    `L ${cx - topWidthHalf + 10} ${geom.bulbBottomY - 1}`,
    `Q ${cx - topWidthHalf + 1} ${geom.bulbBottomY - 1}, ${cx - topWidthHalf + 1} ${geom.bulbBottomY - 12}`,
    `C ${cx - topWidthHalf + 1} ${geom.bulbBottomY - 40}, ${cx - neckHalf - 8} ${geom.bulbTopY + 14}, ${cx - neckHalf} ${neckY}`,
    'Z',
  ].join(' ');

  const rawRatio = capSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / capSeconds)) : 0;
  const effectiveRatio =
    previewDrainRatio !== undefined ? Math.max(0, Math.min(1, rawRatio * (1 - previewDrainRatio))) : rawRatio;

  const topSandHeight = (neckY - topBulbTopY - 8) * Math.max(0.14, effectiveRatio);
  const rippleDip = rippleProgress > 0 ? Math.sin(rippleProgress * Math.PI) * 6 : 0;
  const holdDip = isHolding ? Math.sin(holdProgress * Math.PI * 18) * 1.5 : 0;
  const sandSurfaceY = effectiveRatio <= 0.005 ? neckY : neckY - topSandHeight + rippleDip * 0.4;

  const pathRef = useRef<SVGPathElement | null>(null);
  const [outlineLen, setOutlineLen] = useState(900);
  useEffect(() => {
    if (pathRef.current) {
      setOutlineLen(pathRef.current.getTotalLength());
    }
  }, [width, height]);

  const showStream = isPassActive || (previewDrainRatio !== undefined && previewDrainRatio > 0);
  const highestOrbY = placedOrbs.length > 0 ? Math.min(...placedOrbs.map((o) => o.y - o.radius)) : geom.bulbBottomY - 10;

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

      {selectedOrb && (
        <div
          role="tooltip"
          onClick={() => setSelectedOrb(null)}
          style={{
            position: 'absolute',
            left: Math.max(4, Math.min(width - 140, selectedOrb.x - 66)),
            top: Math.max(6, selectedOrb.y - selectedOrb.radius - 38),
            background: GRAIN_COLORS.surfaceIvory,
            border: `2.5px solid ${GRAIN_COLORS.ink}`,
            boxShadow: `3px 3px 0px ${GRAIN_COLORS.ink}`,
            borderRadius: 9999,
            padding: '5px 12px',
            fontSize: 12,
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
        tabIndex={interactive ? 0 : undefined}
        role={interactive ? 'button' : 'img'}
        aria-label={
          interactive
            ? 'Sand clock. Press and hold for 10 seconds to unlock.'
            : 'Sand clock'
        }
        onKeyDown={(e) => {
          if (interactive && (e.key === ' ' || e.key === 'Enter')) {
            e.preventDefault();
            triggerTapRipple();
          }
        }}
        style={{
          overflow: 'visible',
          cursor: interactive ? 'pointer' : 'default',
          borderRadius: 14,
          transform: !prefersReducedMotion && isHolding ? 'translateY(3px)' : 'translateY(0)',
          transition: prefersReducedMotion ? 'none' : 'transform 90ms ease-out',
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <defs>
          <clipPath id={`top-bulb-${uid}`}>
            <path d={topBulbClipPath} />
          </clipPath>
          <clipPath id={`bot-bulb-${uid}`}>
            <path d={bottomBulbClipPath} />
          </clipPath>
          <linearGradient id={`hold-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={GRAIN_COLORS.tangerine} />
            <stop offset="100%" stopColor={GRAIN_COLORS.acidSky} />
          </linearGradient>
          <pattern
            id={`stipple-${uid}`}
            width="9"
            height="9"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2.5" r="0.85" fill={GRAIN_COLORS.ink} fillOpacity="0.28" />
            <circle cx="6.5" cy="7" r="0.95" fill={GRAIN_COLORS.ink} fillOpacity="0.22" />
            <circle cx="5" cy="1.8" r="0.65" fill={GRAIN_COLORS.ink} fillOpacity="0.24" />
          </pattern>
        </defs>

        {/* Base 4px hard-offset shadow beneath bottom cap */}
        <rect
          x={cx - topWidthHalf - capOverhang + (isHolding ? 0 : 3)}
          y={botCapY + (isHolding ? 0 : 4)}
          width={(topWidthHalf + capOverhang) * 2}
          height={capH}
          rx={capH * 0.45}
          fill={GRAIN_COLORS.ink}
          opacity={isHolding ? 0 : 0.96}
        />

        {/* Top Cap hard shadow */}
        <rect
          x={cx - topWidthHalf - capOverhang + 3}
          y={topCapY + 3}
          width={(topWidthHalf + capOverhang) * 2}
          height={capH}
          rx={capH * 0.45}
          fill={GRAIN_COLORS.ink}
          opacity={0.3}
        />

        {/* Glass Body Fill */}
        <path d={glassOutlinePath} fill={GRAIN_COLORS.glassBlue} />

        {/* Cel-shaded dark inner glass crescent shadow on right walls (matching mockup) */}
        <g clipPath={`url(#top-bulb-${uid})`} opacity={0.14}>
          <path
            d={`M ${cx + topWidthHalf - 16} ${topBulbTopY} L ${cx + topWidthHalf + 4} ${topBulbTopY} L ${cx + neckHalf + 6} ${neckY} L ${cx + neckHalf - 4} ${neckY} C ${cx + neckHalf + 4} ${neckY - 22}, ${cx + topWidthHalf - 12} ${topBulbTopY + 34}, ${cx + topWidthHalf - 16} ${topBulbTopY} Z`}
            fill={GRAIN_COLORS.ink}
          />
        </g>
        <g clipPath={`url(#bot-bulb-${uid})`} opacity={0.12}>
          <path
            d={`M ${cx + neckHalf - 5} ${neckY} L ${cx + neckHalf + 10} ${neckY} L ${cx + topWidthHalf + 4} ${geom.bulbBottomY} L ${cx + topWidthHalf - 18} ${geom.bulbBottomY} C ${cx + topWidthHalf - 10} ${geom.bulbBottomY - 36}, ${cx + neckHalf + 2} ${geom.bulbTopY + 14}, ${cx + neckHalf - 5} ${neckY} Z`}
            fill={GRAIN_COLORS.ink}
          />
        </g>

        {/* Top Bulb 3D Living Curved Sand + Shaded Slope + Stipple Grain */}
        {effectiveRatio > 0.005 && (
          <g clipPath={`url(#top-bulb-${uid})`}>
            {/* 3D Back Meniscus Rim (shaded bowl behind front wave, adapts to any sand color) */}
            <path
              d={`
                M ${cx - topWidthHalf - 4} ${sandSurfaceY + holdDip}
                Q ${cx} ${sandSurfaceY - 18 + rippleDip * 0.5}, ${cx + topWidthHalf + 4} ${sandSurfaceY - 2 - holdDip}
                Q ${cx + topWidthHalf * 0.35} ${sandSurfaceY + 14}, ${cx - topWidthHalf - 4} ${sandSurfaceY + holdDip}
                Z
              `}
              fill={sandColor}
            />
            <path
              d={`
                M ${cx - topWidthHalf - 4} ${sandSurfaceY + holdDip}
                Q ${cx} ${sandSurfaceY - 18 + rippleDip * 0.5}, ${cx + topWidthHalf + 4} ${sandSurfaceY - 2 - holdDip}
                Q ${cx + topWidthHalf * 0.35} ${sandSurfaceY + 14}, ${cx - topWidthHalf - 4} ${sandSurfaceY + holdDip}
                Z
              `}
              fill={GRAIN_COLORS.ink}
              fillOpacity={0.2}
              stroke={GRAIN_COLORS.ink}
              strokeWidth={1.6}
            />
            {/* Main Front S-Wave Sand Body */}
            <path
              d={`
                M ${cx - topWidthHalf - 4} ${sandSurfaceY - 4 + holdDip}
                C ${cx - topWidthHalf * 0.35} ${sandSurfaceY - 12 + rippleDip}, ${cx + topWidthHalf * 0.15} ${sandSurfaceY + 18 + rippleDip * 0.5}, ${cx + topWidthHalf + 4} ${sandSurfaceY - 3 - holdDip}
                L ${cx + topWidthHalf + 4} ${neckY + 4}
                L ${cx - topWidthHalf - 4} ${neckY + 4}
                Z
              `}
              fill={sandColor}
              stroke={GRAIN_COLORS.ink}
              strokeWidth={1.6}
            />
            {/* Right-side cel-shaded dark sand wedge */}
            <path
              d={`
                M ${cx + 2} ${sandSurfaceY + 10}
                Q ${cx + topWidthHalf * 0.5} ${sandSurfaceY + 4}, ${cx + topWidthHalf + 2} ${sandSurfaceY - 2}
                L ${cx + neckHalf + 4} ${neckY + 2}
                L ${cx + 2} ${neckY + 2}
                Z
              `}
              fill={GRAIN_COLORS.ink}
              fillOpacity={0.14}
            />
            {/* Stipple grain concentrated near right funnel & neck */}
            <path
              d={`
                M ${cx - topWidthHalf} ${Math.max(sandSurfaceY - 2, neckY - 62)}
                L ${cx + topWidthHalf} ${Math.max(sandSurfaceY - 2, neckY - 62)}
                L ${cx + topWidthHalf} ${neckY + 2}
                L ${cx - topWidthHalf} ${neckY + 2}
                Z
              `}
              fill={`url(#stipple-${uid})`}
            />
          </g>
        )}

        {/* Steady Falling Sand Stream + micro-droplets */}
        {showStream && (
          <g>
            <path
              d={`M ${cx - 2.2} ${neckY - 2} L ${cx + 2.2} ${neckY - 2} L ${cx + 0.9} ${Math.max(neckY + 24, highestOrbY + 6)} L ${cx - 0.9} ${Math.max(neckY + 24, highestOrbY + 6)} Z`}
              fill={sandColor}
            />
            {[0, 0.22, 0.48, 0.74].map((offset, i) => {
              const frac = (streamTick + offset) % 1;
              const py = neckY + 6 + frac * Math.max(24, highestOrbY - neckY - 6);
              return (
                <circle
                  key={i}
                  cx={cx + (i % 2 === 0 ? -1.8 : 1.8)}
                  cy={py}
                  r={1.3}
                  fill={sandColor}
                />
              );
            })}
          </g>
        )}

        {/* Zero-Overlap, Zero-Bounce 3D Cel-Shaded Marbles in Bottom Bulb */}
        {placedOrbs.map((orb) => {
          const isSelected = selectedOrb?.id === orb.id;
          return (
            <g key={orb.id}>
              <defs>
                <clipPath id={`orb-clip-${uid}-${orb.id}`}>
                  <circle cx={orb.x} cy={orb.y} r={orb.radius} />
                </clipPath>
              </defs>
              {/* Base orb fill */}
              <circle cx={orb.x} cy={orb.y} r={orb.radius} fill={orb.orbColor} />
              {/* Bottom-right crescent cel shadow inside orb */}
              <g clipPath={`url(#orb-clip-${uid}-${orb.id})`}>
                <path
                  d={`M ${orb.x - orb.radius} ${orb.y + orb.radius * 0.25} A ${orb.radius * 1.15} ${orb.radius * 1.15} 0 0 0 ${orb.x + orb.radius * 0.55} ${orb.y - orb.radius} L ${orb.x + orb.radius * 1.3} ${orb.y + orb.radius * 1.3} L ${orb.x - orb.radius * 1.1} ${orb.y + orb.radius * 1.3} Z`}
                  fill={GRAIN_COLORS.ink}
                  fillOpacity="0.22"
                />
              </g>
              {/* Crisp glossy top-left white highlight arc/dot */}
              <ellipse
                cx={orb.x - orb.radius * 0.34}
                cy={orb.y - orb.radius * 0.34}
                rx={Math.max(2, orb.radius * 0.26)}
                ry={Math.max(1.4, orb.radius * 0.16)}
                transform={`rotate(-35 ${orb.x - orb.radius * 0.34} ${orb.y - orb.radius * 0.34})`}
                fill={GRAIN_COLORS.white}
                fillOpacity="0.9"
              />
              {/* Crisp thick ink stroke */}
              <circle
                cx={orb.x}
                cy={orb.y}
                r={orb.radius}
                fill="none"
                stroke={GRAIN_COLORS.ink}
                strokeWidth={isSelected ? 3.4 : 2.5}
              />
            </g>
          );
        })}

        {/* Crisp White Left Glass Specular Arcs */}
        <path
          d={`M ${cx - topWidthHalf + 13} ${topBulbTopY + 12} C ${cx - topWidthHalf + 13} ${topBulbTopY + 46}, ${cx - neckHalf - 22} ${neckY - 30}, ${cx - neckHalf - 11} ${neckY - 14}`}
          fill="none"
          stroke={GRAIN_COLORS.white}
          strokeWidth={4}
          strokeLinecap="round"
          opacity={0.85}
        />
        <path
          d={`M ${cx - topWidthHalf + 14} ${geom.bulbBottomY - 22} C ${cx - topWidthHalf + 14} ${geom.bulbBottomY - 54}, ${cx - neckHalf - 22} ${geom.bulbTopY + 34}, ${cx - neckHalf - 11} ${geom.bulbTopY + 16}`}
          fill="none"
          stroke={GRAIN_COLORS.white}
          strokeWidth={4}
          strokeLinecap="round"
          opacity={0.8}
        />

        {/* Thick Ink Glass Outline + Clockwise 10s Hold Sweep */}
        <path
          ref={pathRef}
          d={glassOutlinePath}
          fill="none"
          stroke={GRAIN_COLORS.ink}
          strokeWidth={strokeW}
          strokeLinejoin="round"
        />
        {holdProgress > 0 && (
          <path
            d={glassOutlinePath}
            fill="none"
            stroke={`url(#hold-grad-${uid})`}
            strokeWidth={strokeW + 2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={outlineLen}
            strokeDashoffset={outlineLen * (1 - holdProgress)}
          />
        )}

        {/* Top & Bottom Cel-Shaded Dark Plum Caps (matching mockup) */}
        <g>
          <rect
            x={cx - topWidthHalf - capOverhang}
            y={topCapY}
            width={(topWidthHalf + capOverhang) * 2}
            height={capH}
            rx={capH * 0.45}
            fill="#2B213A"
            stroke={GRAIN_COLORS.ink}
            strokeWidth={strokeW}
          />
          <line
            x1={cx - topWidthHalf - capOverhang + 10}
            y1={topCapY + 3.5}
            x2={cx + topWidthHalf + capOverhang - 18}
            y2={topCapY + 3.5}
            stroke="#57476E"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </g>

        <g>
          <rect
            x={cx - topWidthHalf - capOverhang}
            y={botCapY}
            width={(topWidthHalf + capOverhang) * 2}
            height={capH}
            rx={capH * 0.45}
            fill="#2B213A"
            stroke={GRAIN_COLORS.ink}
            strokeWidth={strokeW}
          />
          <line
            x1={cx - topWidthHalf - capOverhang + 10}
            y1={botCapY + 3.5}
            x2={cx + topWidthHalf + capOverhang - 18}
            y2={botCapY + 3.5}
            stroke="#57476E"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}
