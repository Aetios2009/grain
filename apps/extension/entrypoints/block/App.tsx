import {
  formatCountdown,
  getLocalDateString,
  selectBlockScreenItem,
  type BlockScreenItem,
} from '@grain/shared';
import { useEffect, useMemo, useState } from 'react';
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

  const today = getLocalDateString(new Date(nowMs), state.currentUser.timezone);
  const floorUsedToday = state.currentUser.floor_used_date === today;

  const floorRemainingSec = useMemo(() => {
    if (!state.floorExpiresAt) return 0;
    const diff = Math.floor((Date.parse(state.floorExpiresAt) - nowMs) / 1000);
    return Math.max(0, diff);
  }, [state.floorExpiresAt, nowMs]);

  const isFloorActive = floorRemainingSec > 0;

  // Auto-re-lock when Safety Floor hits 0:00
  useEffect(() => {
    if (state.floorExpiresAt && floorRemainingSec <= 0) {
      void grainStore.finalizeExpiredPassIfNeeded();
    }
  }, [state.floorExpiresAt, floorRemainingSec]);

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

  async function handleSafetyFloor() {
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
  }

  async function handleOpenGrain() {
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
  }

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
            <div className="grain-floor-live-pill" data-testid="safety-floor-countdown">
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

        {/* Zone 3: Standardized 2-Button Footer */}
        <section className="grain-block-actions">
          <button
            type="button"
            className={`grain-btn ${
              isFloorActive
                ? 'grain-btn-sky'
                : floorUsedToday
                  ? 'grain-btn-muted'
                  : 'grain-btn-ivory'
            }`}
            disabled={floorUsedToday && !isFloorActive}
            onClick={handleSafetyFloor}
          >
            {isFloorActive ? (
              <>
                <span>SAFETY FLOOR ACTIVE</span>
                <span className="tabular-nums">• {formatCountdown(floorRemainingSec)}</span>
              </>
            ) : floorUsedToday ? (
              'USED TODAY'
            ) : (
              '5-Minute Safety Floor'
            )}
          </button>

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
