import {
  formatCountdown,
  selectBlockScreenItem,
  type BlockScreenItem,
} from '@grain/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { parseBlockPageParams } from '../../src/lib/dnrRules';
import { grainStore, useGrainStore } from '../../src/lib/grainStore';

export interface BlockAppProps {
  previewMediaKey?: BlockScreenItem['mediaKey'];
  onOpenGrainOverride?: () => void;
}

export function BlockApp({ previewMediaKey, onOpenGrainOverride }: BlockAppProps = {}) {
  const state = useGrainStore();
  const [{ domain, target }] = useState(() => parseBlockPageParams(window.location.search));
  const [floorError, setFloorError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [seed] = useState(() => Math.random());

  // Tick every second while Safety Floor or Active Pass is live
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const item: BlockScreenItem = useMemo(() => {
    const selected = selectBlockScreenItem(state.currentUser.tone_mode, state.notes, () => seed);
    if (previewMediaKey) {
      return { ...selected, mediaKey: previewMediaKey };
    }
    return selected;
    // Freeze screen selection on initial load unless tone/notes explicitly change before mount finishes
  }, [state.initialized, state.currentUser.tone_mode, state.notes.length, seed, previewMediaKey]);

  const floorState = grainStore.getSafetyFloorState(nowMs);
  const floorRemainingSec = floorState.status === 'active' ? floorState.remainingSeconds : 0;
  const isFloorActive = floorState.status === 'active';
  const isFloorPaused = floorState.status === 'paused_remaining';
  const isFloorExhausted = floorState.status === 'exhausted';

  // Auto-re-lock when Safety Floor hits 0:00
  useEffect(() => {
    if (state.floorExpiresAt && Date.parse(state.floorExpiresAt) <= nowMs) {
      void grainStore.finalizeExpiredPassIfNeeded();
    }
  }, [state.floorExpiresAt, nowMs]);

  const stickerColor =
    item.sticker === 'ROAST'
      ? '#FF5C00'
      : item.sticker === 'SUPPORTIVE'
        ? '#00C2FF'
        : '#F59E0B';

  const memeUrl =
    typeof chrome !== 'undefined' && chrome.runtime?.getURL
      ? chrome.runtime.getURL(`memes/${item.mediaKey}.webp`)
      : `/memes/${item.mediaKey}.webp`;

  const handleSafetyFloor = useCallback(async () => {
    setFloorError(null);
    if (isFloorActive && target) {
      window.location.href = target;
      return;
    }
    const res = await grainStore.useSafetyFloor();
    if (!res.ok) {
      setFloorError(res.error ?? 'Safety floor unavailable.');
      return;
    }
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      try {
        await chrome.runtime.sendMessage({
          type: 'USE_FLOOR',
          expiresAt: res.expiresAt,
        });
      } catch {
        // ignore if background unavailable
      }
    }
    if (target) {
      window.setTimeout(() => {
        window.location.href = target;
      }, 450);
    }
  }, [isFloorActive, target]);

  const handleStopFloorEarly = useCallback(async () => {
    setFloorError(null);
    const res = await grainStore.stopSafetyFloorEarly();
    if (!res.ok) {
      setFloorError(res.error ?? 'Could not stop safety floor.');
      return;
    }
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
      try {
        await chrome.runtime.sendMessage({ type: 'STOP_FLOOR' });
      } catch {
        // ignore if background unavailable
      }
    }
  }, []);

  const handleOpenGrain = useCallback(async () => {
    if (onOpenGrainOverride) {
      onOpenGrainOverride();
      return;
    }
    const targetTab = state.group ? 'group' : 'personal';
    if (typeof chrome !== 'undefined' && chrome.action?.openPopup) {
      try {
        await chrome.action.openPopup();
        return;
      } catch {
        // Fallback to opening popup page in tab if openPopup requires gesture outside tab
      }
    }
    const popupUrl =
      typeof chrome !== 'undefined' && chrome.runtime?.getURL
        ? chrome.runtime.getURL(`/popup.html?tab=${targetTab}`)
        : `/popup.html?tab=${targetTab}`;
    window.open(popupUrl, '_blank', 'noopener');
  }, [onOpenGrainOverride, state.group]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'o' || e.key === 'Escape') {
        e.preventDefault();
        void handleOpenGrain();
      } else if (key === 'f' && !isFloorExhausted && !isFloorActive) {
        e.preventDefault();
        void handleSafetyFloor();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleOpenGrain, handleSafetyFloor, isFloorActive, isFloorExhausted]);

  return (
    <main className="grain-block-viewport">
      <div className="grain-paper-overlay" aria-hidden="true" />
      <div className="grain-block-card-shell">
        {/* Top brand bar + optional active 5-min Safety Floor countdown pill */}
        <div className="grain-block-topbar">
          <div className="grain-wordmark-row">
            <span className="grain-wordmark">GRAIN</span>
            {domain && <span className="grain-domain-chip">{domain.toUpperCase()}</span>}
          </div>
          {isFloorActive && (
            <div
              className="grain-floor-live-pill"
              data-testid="safety-floor-countdown"
              aria-live="polite"
            >
              <span>5M FLOOR</span>
              <span className="tabular-nums">{formatCountdown(floorRemainingSec)}</span>
            </div>
          )}
        </div>

        {/* Zone 1: Top #F59E0B Meme Frame with tilted corner sticker & 5% zine grain */}
        <section className="grain-block-meme-frame">
          <div className="grain-zine-overlay" aria-hidden="true" />
          <span
            className="grain-tilted-sticker"
            style={{ backgroundColor: stickerColor }}
          >
            {item.sticker}
          </span>
          <img
            src={memeUrl}
            alt={item.sticker}
            className="grain-block-meme-img"
          />
        </section>

        {/* Zone 2: Middle centered bold message + muted attribution */}
        <section className="grain-block-copy">
          <h1 className="grain-block-message">{item.message}</h1>
          <p className="grain-block-attribution">{item.attribution}</p>
        </section>

        {floorError && <p className="grain-inline-error">{floorError}</p>}

        {/* Zone 3: Standardized 2-Button Footer (+ Stop Early when Safety Floor active) */}
        <section className="grain-block-actions">
          {isFloorActive ? (
            <div style={{ display: 'flex', gap: 8 }}>
              {target && (
                <button
                  type="button"
                  className="grain-btn grain-btn-sky"
                  style={{ flex: 1 }}
                  onClick={handleSafetyFloor}
                >
                  <span>CONTINUE</span>
                  <span className="tabular-nums">• {formatCountdown(floorRemainingSec)}</span>
                </button>
              )}
              <button
                type="button"
                className="grain-btn grain-btn-ivory"
                style={{ flex: 1 }}
                onClick={() => void handleStopFloorEarly()}
              >
                STOP FLOOR EARLY ({formatCountdown(floorRemainingSec)})
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={`grain-btn ${
                isFloorExhausted
                  ? 'grain-btn-muted'
                  : isFloorPaused
                    ? 'grain-btn-marigold'
                    : 'grain-btn-ivory'
              }`}
              disabled={isFloorExhausted}
              onClick={handleSafetyFloor}
            >
              {isFloorExhausted
                ? 'USED TODAY'
                : isFloorPaused
                  ? `Use Rest of 5m Floor (${formatCountdown(floorState.remainingSeconds)} left)`
                  : '5-Minute Safety Floor'}
            </button>
          )}

          <button
            type="button"
            className="grain-btn grain-btn-tangerine"
            onClick={handleOpenGrain}
          >
            Open Grain
          </button>
        </section>
      </div>
    </main>
  );
}

export default BlockApp;
