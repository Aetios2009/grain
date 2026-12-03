import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { BarChart3, Home, Hourglass, Users } from 'lucide-react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GRAIN_BORDERS, GRAIN_COLORS } from '@grain/shared';
import { OnboardingWizard } from './screens/OnboardingWizard';
import { SettingsView } from './screens/SettingsView';
import { TabGroupChat } from './screens/TabGroupChat';
import { TabGroupClock } from './screens/TabGroupClock';
import { TabPersonalClock } from './screens/TabPersonalClock';
import { TabStatistics } from './screens/TabStatistics';
import { UnlockPassSheet } from './screens/UnlockPassSheet';
import { GrainProvider, useGrain } from './services/grainStore';
import { POP_FONTS, PaperGrainOverlay } from './styles/popZine';

type TabKey = 'personal' | 'group' | 'chat' | 'stats';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'personal', label: 'PERSONAL' },
  { key: 'group', label: 'GROUP' },
  { key: 'chat', label: 'CHAT' },
  { key: 'stats', label: 'STATS' },
];

function GrainShell({
  activeTab,
  setActiveTab,
}: {
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
}) {
  const { state } = useGrain();
  const [settingsScope, setSettingsScope] = useState<'personal' | 'group' | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);

  // Handle grain:// deep links (from native Android BlockOverlayManager)
  useEffect(() => {
    const routeUrl = (url: string | null) => {
      if (!url) return;
      if (url.includes('group-chat')) setActiveTab('chat');
      else if (url.includes('personal')) setActiveTab('personal');
      else if (url.includes('group-clock')) setActiveTab('group');
    };

    void Linking.getInitialURL().then(routeUrl);
    const sub = Linking.addEventListener('url', ({ url }) => routeUrl(url));
    return () => sub.remove();
  }, [setActiveTab]);

  if (!state.isAuthenticated || !state.onboardingCompleted) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <PaperGrainOverlay />
        <OnboardingWizard />
      </SafeAreaView>
    );
  }

  if (settingsScope) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <PaperGrainOverlay />
        <SettingsView
          scope={settingsScope}
          onBack={() => setSettingsScope(null)}
          onJumpToGroupTab={() => {
            setSettingsScope(null);
            setActiveTab('group');
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <PaperGrainOverlay />

      <View style={styles.body}>
        {activeTab === 'personal' && (
          <TabPersonalClock
            onOpenSettings={() => setSettingsScope('personal')}
            onOpenUnlockSheet={() => setUnlockOpen(true)}
          />
        )}
        {activeTab === 'group' && (
          <TabGroupClock
            onOpenUnlockSheet={() => setUnlockOpen(true)}
            onOpenGroupSettings={() => setSettingsScope('group')}
          />
        )}
        {activeTab === 'chat' && <TabGroupChat />}
        {activeTab === 'stats' && <TabStatistics />}
      </View>

      {/* 4-Tab Pop-Zine Bottom Bar matching mockup (bold icon-only + #FF5C00 active block) */}
      <View style={styles.tabBar}>
        {TABS.map((t) => {
          const active = activeTab === t.key;
          return (
            <Pressable
              key={t.key}
              accessibilityLabel={t.label}
              onPress={() => setActiveTab(t.key)}
              style={[styles.tabItem, active && styles.tabItemActive]}
            >
              {t.key === 'personal' && (
                <Home size={24} strokeWidth={2.4} color={GRAIN_COLORS.ink} />
              )}
              {t.key === 'group' && (
                <Hourglass size={24} strokeWidth={2.4} color={GRAIN_COLORS.ink} />
              )}
              {t.key === 'stats' && (
                <BarChart3 size={24} strokeWidth={2.4} color={GRAIN_COLORS.ink} />
              )}
              {t.key === 'chat' && (
                <Users size={24} strokeWidth={2.4} color={GRAIN_COLORS.ink} />
              )}
              {active && <View style={styles.tabActiveLine} />}
            </Pressable>
          );
        })}
      </View>

      <UnlockPassSheet
        visible={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        onSubmitted={(mode) => {
          if (mode === 'focus_request') {
            setActiveTab('chat');
          }
        }}
      />
    </SafeAreaView>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('personal');
  const handleNavigate = useCallback((tab: TabKey) => {
    setActiveTab(tab);
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" backgroundColor={GRAIN_COLORS.canvasCream} />
      <GrainProvider onNavigateTab={handleNavigate}>
        <GrainShell activeTab={activeTab} setActiveTab={setActiveTab} />
      </GrainProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: GRAIN_COLORS.canvasCream,
  },
  body: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    height: 64,
    backgroundColor: GRAIN_COLORS.canvasCream,
    borderTopWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRightWidth: 1.5,
    borderColor: GRAIN_COLORS.ink,
  },
  tabItemActive: {
    backgroundColor: GRAIN_COLORS.tangerine,
  },
  tabActiveLine: {
    position: 'absolute',
    bottom: 6,
    width: '62%',
    height: 3.5,
    borderRadius: 99,
    backgroundColor: GRAIN_COLORS.ink,
  },
  tabLabel: {
    fontFamily: POP_FONTS.display,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});
