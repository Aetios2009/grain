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
          onClick={() => {
            void grainStore.resetDemoState();
            setScreen('app');
          }}
        >
          Reset Demo
        </button>
      </div>

      {/* Exact Phone Aspect-Ratio Viewport (390 × 844 — 9:19.5) */}
      <div
        style={{
          width: 390,
          maxWidth: 'calc(100vw - 24px)',
          aspectRatio: '390 / 844',
          maxHeight: 'calc(100vh - 88px)',
          background: GRAIN_COLORS.ink,
          borderRadius: 38,
          padding: 10,
          boxShadow: '6px 6px 0px #1E152A',
          border: '3px solid #1E152A',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Minimal speaker / notch bar */}
        <div
          style={{
            height: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 74,
              height: 6,
              borderRadius: 9999,
              background: '#382C4A',
            }}
          />
        </div>

        <div
          className="grain-phone-screen"
          style={{
            position: 'relative',
            flex: 1,
            borderRadius: 28,
            overflow: 'hidden',
            background: GRAIN_COLORS.canvasCream,
            border: '2px solid #1E152A',
          }}
        >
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
  );
}
