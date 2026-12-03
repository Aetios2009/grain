import { GRAIN_COLORS } from '@grain/shared';
import { BarChart2, Hourglass, MessageSquare, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { OnboardingWizard } from '../../src/components/OnboardingWizard';
import { SettingsView } from '../../src/components/SettingsView';
import { TabGroupChat } from '../../src/components/TabGroupChat';
import { TabGroupClock } from '../../src/components/TabGroupClock';
import { TabPersonalClock } from '../../src/components/TabPersonalClock';
import { TabStatistics } from '../../src/components/TabStatistics';
import { UnlockPassSheet } from '../../src/components/UnlockPassSheet';
import { grainStore, useGrainStore } from '../../src/lib/grainStore';
import { STORAGE_KEYS, storageGet, storageSet } from '../../src/lib/storage';

type TabKey = 'personal' | 'group' | 'chat' | 'stats';

const TABS: { id: TabKey; label: string; Icon: typeof Hourglass }[] = [
  { id: 'personal', label: 'Personal', Icon: Hourglass },
  { id: 'group', label: 'Group', Icon: Users },
  { id: 'chat', label: 'Chat', Icon: MessageSquare },
  { id: 'stats', label: 'Stats', Icon: BarChart2 },
];

export function PopupApp() {
  const state = useGrainStore();
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param === 'group' || param === 'chat' || param === 'stats' || param === 'personal') {
      return param;
    }
    return 'personal';
  });
  const [settingsScope, setSettingsScope] = useState<'personal' | 'group' | null>(null);
  const [unlockSheetMode, setUnlockSheetMode] = useState<'unlock' | 'focus_request' | null>(null);
  const [showIncognitoNudge, setShowIncognitoNudge] = useState(false);

  // Check Chrome Incognito enforcement permission
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const dismissed = await storageGet<boolean>(STORAGE_KEYS.INCOGNITO_DISMISSED);
      if (dismissed || cancelled) return;

      if (typeof chrome !== 'undefined' && chrome.extension?.isAllowedIncognitoAccess) {
        try {
          const allowed = await new Promise<boolean>((resolve) => {
            chrome.extension.isAllowedIncognitoAccess((val) => resolve(Boolean(val)));
          });
          if (!allowed && !cancelled) {
            setShowIncognitoNudge(true);
          }
        } catch {
          // ignore outside extension runtime
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function dismissIncognitoNudge() {
    setShowIncognitoNudge(false);
    await storageSet(STORAGE_KEYS.INCOGNITO_DISMISSED, true);
  }

  const activeTabIndex = TABS.findIndex((t) => t.id === activeTab);

  // Figma-grade keyboard shortcuts: 1-4 tabs, S settings, Esc dismiss
  useEffect(() => {
    if (!state.authenticated || !state.onboardingCompleted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        if (unlockSheetMode) {
          e.preventDefault();
          setUnlockSheetMode(null);
          return;
        }
        if (settingsScope) {
          e.preventDefault();
          setSettingsScope(null);
          return;
        }
        if (state.actionBanner) {
          e.preventDefault();
          grainStore.clearActionBanner();
        }
        return;
      }

      if (isTyping || unlockSheetMode) return;

      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        e.preventDefault();
        const nextTab = TABS[Number(e.key) - 1];
        if (nextTab) {
          setSettingsScope(null);
          setActiveTab(nextTab.id);
        }
        return;
      }

      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSettingsScope((prev) =>
          prev ? null : activeTab === 'group' ? 'group' : 'personal'
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    settingsScope,
    state.actionBanner,
    state.authenticated,
    state.onboardingCompleted,
    unlockSheetMode,
  ]);

  return (
    <div className="grain-popup-shell">
      <div className="grain-paper-overlay" aria-hidden="true" />

      {/* Dismissible #F59E0B Incognito Nudge Strip */}
      {showIncognitoNudge && (
        <div className="grain-incognito-nudge" role="status">
          <span>Enable &ldquo;Allow in Incognito&rdquo; in Extension Details to block private tabs.</span>
          <button
            type="button"
            aria-label="Dismiss incognito reminder"
            onClick={() => void dismissIncognitoNudge()}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 2,
              cursor: 'pointer',
              color: GRAIN_COLORS.ink,
              display: 'flex',
              flexShrink: 0,
            }}
          >
            <X size={15} strokeWidth={2.5} />
          </button>
        </div>
      )}

      {!state.authenticated || !state.onboardingCompleted ? (
        <OnboardingWizard state={state} />
      ) : settingsScope ? (
        <div className="grain-popup-scroll">
          <SettingsView
            state={state}
            scope={settingsScope}
            onBack={() => setSettingsScope(null)}
          />
        </div>
      ) : (
        <>
          <div className="grain-popup-scroll">
            {state.actionBanner && (
              <div
                className="grain-inline-info"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span>{state.actionBanner}</span>
                <button
                  type="button"
                  onClick={() => grainStore.clearActionBanner()}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    fontWeight: 900,
                  }}
                >
                  ✕
                </button>
              </div>
            )}

            {activeTab === 'personal' && (
              <TabPersonalClock
                state={state}
                onOpenSettings={() => setSettingsScope('personal')}
                onOpenUnlockSheet={(mode) => setUnlockSheetMode(mode)}
              />
            )}
            {activeTab === 'group' && (
              <TabGroupClock
                state={state}
                onOpenGroupSettings={() => setSettingsScope('group')}
                onOpenUnlockSheet={(mode) => setUnlockSheetMode(mode)}
              />
            )}
            {activeTab === 'chat' && <TabGroupChat state={state} />}
            {activeTab === 'stats' && <TabStatistics state={state} />}
          </div>

          {/* Fixed Bottom 4-Tab Bar (Mockup-matched bold icons) */}
          <nav className="grain-tabbar" aria-label="Main navigation">
            <div
              className="grain-tab-indicator"
              style={{ transform: `translateX(${Math.max(0, activeTabIndex) * 100}%)` }}
            />
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={`${label} (${TABS.findIndex((t) => t.id === id) + 1})`}
                  aria-label={label}
                  className="grain-tab-btn"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={23} strokeWidth={2.4} />
                </button>
              );
            })}
          </nav>

          {unlockSheetMode && (
            <UnlockPassSheet
              mode={unlockSheetMode}
              state={state}
              onClose={() => setUnlockSheetMode(null)}
              onSubmitted={() => {
                if (unlockSheetMode === 'focus_request') {
                  setActiveTab('chat');
                }
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

export default PopupApp;
