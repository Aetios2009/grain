import { GRAIN_COLORS, MEME_MANIFEST, type MediaKey } from '@grain/shared';
import { useState } from 'react';
import { BlockApp } from '../entrypoints/block/App';
import { PopupApp } from '../entrypoints/popup/App';
import { grainStore, useGrainStore } from '../src/lib/grainStore';

type PreviewScreen = 'app' | 'block' | 'onboarding';

export function PhoneUiWorkbench() {
  const state = useGrainStore();
  const [screen, setScreen] = useState<PreviewScreen>('app');
  const [memeIdx, setMemeIdx] = useState(0);

  const currentMeme: MediaKey = MEME_MANIFEST[memeIdx]!.key;

  async function switchScreen(next: PreviewScreen) {
    setScreen(next);
    if (next === 'onboarding') {
      await grainStore.setDemoPreviewFlags({ onboardingCompleted: false });
    } else if (!state.onboardingCompleted) {
      await grainStore.setDemoPreviewFlags({ onboardingCompleted: true });
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#EAE4D3',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '14px 16px 20px',
        gap: 12,
      }}
    >
      {/* Compact Dev Workbench Bar (Outside the Phone Aspect-Ratio Viewport) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          maxWidth: 760,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 18,
            letterSpacing: '-0.02em',
            color: GRAIN_COLORS.ink,
            marginRight: 4,
          }}
        >
          GRAIN UI • 9:19.5 PHONE
        </span>

        <button
          type="button"
          className={`grain-pill-btn ${screen === 'app' ? 'active' : ''}`}
          onClick={() => void switchScreen('app')}
        >
          App (4 Tabs)
        </button>
        <button
          type="button"
          className={`grain-pill-btn ${screen === 'block' ? 'active' : ''}`}
          onClick={() => void switchScreen('block')}
        >
          Block Screen
        </button>
        <button
          type="button"
          className={`grain-pill-btn ${screen === 'onboarding' ? 'active' : ''}`}
          onClick={() => void switchScreen('onboarding')}
        >
          Onboarding
        </button>

        {screen === 'block' && (
          <>
            <button
              type="button"
              className="grain-pill-btn"
              style={{ background: GRAIN_COLORS.marigold }}
              onClick={() => setMemeIdx((i) => (i + 1) % MEME_MANIFEST.length)}
            >
              Meme {memeIdx + 1}/10: {currentMeme}
            </button>
            <button
              type="button"
              className="grain-pill-btn"
              onClick={() =>
                void grainStore.setDemoPreviewFlags({
                  toneMode: state.currentUser.tone_mode === 'roast' ? 'supportive' : 'roast',
                })
              }
            >
              Tone: {state.currentUser.tone_mode.toUpperCase()}
            </button>
          </>
        )}

        {screen === 'app' && (
          <button
            type="button"
            className="grain-pill-btn"
            onClick={() =>
              void grainStore.setDemoPreviewFlags({
                soloMode: Boolean(state.group),
              })
            }
          >
            {state.group ? 'Switch to Solo' : 'Switch to Group'}
          </button>
        )}

        <button
          type="button"
          className="grain-pill-btn"
          style={{
            background: state.floorExpiresAt ? GRAIN_COLORS.marigold : undefined,
          }}
          onClick={() => {
            if (state.floorExpiresAt) {
              void grainStore.stopSafetyFloorEarly();
            } else {
              void grainStore.useSafetyFloor();
            }
          }}
        >
          {state.floorExpiresAt ? 'Stop 5m Floor Early' : 'Test 5m Floor'}
        </button>

        <button
          type="button"
          className="grain-pill-btn"
          onClick={() => {
            void grainStore.resetDemoState();
            setScreen('app');
          }}
        >
          Reset Demo
        </button>

        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            fontWeight: 700,
            color: GRAIN_COLORS.mutedText,
            padding: '4px 8px',
            borderRadius: 9999,
            border: `1.5px solid ${GRAIN_COLORS.ink}`,
            background: GRAIN_COLORS.surfaceIvory,
          }}
          title="Keyboard shortcuts inside the app"
        >
          1-4 Tabs • S Settings • Esc Close
        </span>
      </div>

      {/* Exact Phone Aspect-Ratio Viewport (390 × 844 — 9:19.5) Matching Mockup */}
      <div
        style={{
          width: 394,
          maxWidth: 'calc(100vw - 24px)',
          aspectRatio: '390 / 844',
          maxHeight: 'calc(100vh - 84px)',
          background: '#22182F',
          borderRadius: 48,
          padding: 10,
          boxShadow: '0 18px 40px rgba(30, 21, 42, 0.22), 0 0 0 2px #4A3B5E',
          border: '3px solid #1E152A',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          className="grain-phone-screen"
          style={{
            position: 'relative',
            flex: 1,
            borderRadius: 38,
            overflow: 'hidden',
            background: GRAIN_COLORS.canvasCream,
            border: '2px solid #1E152A',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Authentic Mockup iPhone Status Bar (9:41 + Dynamic Island + Signal/Wifi/Battery) */}
          <div
            style={{
              height: 44,
              padding: '10px 22px 4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: GRAIN_COLORS.canvasCream,
              flexShrink: 0,
              zIndex: 20,
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: 13,
                fontWeight: 800,
                letterSpacing: '-0.02em',
                color: GRAIN_COLORS.ink,
                width: 48,
              }}
            >
              9:41
            </span>

            {/* Dynamic Island */}
            <div
              style={{
                width: 96,
                height: 24,
                borderRadius: 9999,
                background: '#110C18',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                paddingRight: 8,
                boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)',
              }}
            >
              <div
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 9999,
                  background: '#1E293B',
                  border: '1px solid #334155',
                }}
              />
            </div>

            {/* Signal, Wi-Fi, Battery SVG */}
            <svg width="56" height="12" viewBox="0 0 56 12" fill="none" aria-hidden="true">
              <rect x="0" y="7" width="3" height="5" rx="1" fill="#1E152A" />
              <rect x="4.5" y="5" width="3" height="7" rx="1" fill="#1E152A" />
              <rect x="9" y="2.5" width="3" height="9.5" rx="1" fill="#1E152A" />
              <rect x="13.5" y="0" width="3" height="12" rx="1" fill="#1E152A" />
              <path
                d="M22.5 8.8 C24.3 7.2 26.7 7.2 28.5 8.8 M20.5 6.2 C23.4 3.6 27.6 3.6 30.5 6.2 M24.7 10.7 A1.1 1.1 0 1 0 26.3 10.7"
                stroke="#1E152A"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <rect
                x="35"
                y="1.5"
                width="18"
                height="9"
                rx="2.5"
                stroke="#1E152A"
                strokeWidth="1.4"
              />
              <rect x="37" y="3.5" width="13" height="5" rx="1" fill="#1E152A" />
              <path d="M54 4.5 V7.5" stroke="#1E152A" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>

          <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
            {screen === 'block' ? (
              <BlockApp
                previewMediaKey={currentMeme}
                onOpenGrainOverride={() => void switchScreen('app')}
              />
            ) : (
              <PopupApp />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
