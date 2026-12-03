import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { BarChart2, Hourglass, MessageSquare, Users } from 'lucide-react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GRAIN_BORDERS, GRAIN_COLORS, GRAIN_TIMING } from '@grain/shared';
import { OnboardingWizard } from './screens/OnboardingWizard';
import { SettingsView } from './screens/SettingsView';
import { TabGroupChat } from './screens/TabGroupChat';
import { TabGroupClock } from './screens/TabGroupClock';
import { TabPersonalClock } from './screens/TabPersonalClock';
import { TabStatistics } from './screens/TabStatistics';
import { UnlockPassSheet } from './screens/UnlockPassSheet';
import { GrainProvider, useGrain } from './services/grainStore';
import { PaperGrainOverlay } from './styles/popZine';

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
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const activeIndex = Math.max(0, TABS.findIndex((t) => t.key === activeTab));
  const indicatorX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (tabBarWidth <= 0) return;
    const tabWidth = tabBarWidth / TABS.length;
    Animated.timing(indicatorX, {
      toValue: activeIndex * tabWidth,
      duration: GRAIN_TIMING.tabSnapMs,
      easing: Easing.bezier(0.2, 0.9, 0.3, 1),
      useNativeDriver: true,
    }).start();
  }, [activeIndex, indicatorX, tabBarWidth]);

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

      {/* 4-Tab Pop-Zine Bottom Bar matching extension & mockup (140ms sliding #FF5C00 block) */}
      <View
        style={styles.tabBar}
        onLayout={(e) => setTabBarWidth(e.nativeEvent.layout.width)}
      >
        {tabBarWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.tabIndicator,
              {
                width: tabBarWidth / TABS.length,
                transform: [{ translateX: indicatorX }],
              },
            ]}
          >
            <View style={styles.tabActiveLine} />
          </Animated.View>
        )}
        {TABS.map((t) => {
          const active = activeTab === t.key;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t.label}
              onPress={() => {
                if (activeTab !== t.key) {
                  void Haptics.selectionAsync();
                }
                setActiveTab(t.key);
              }}
              style={styles.tabItem}
            >
              {t.key === 'personal' && (
                <Hourglass size={23} strokeWidth={2.4} color={GRAIN_COLORS.ink} />
              )}
              {t.key === 'group' && (
                <Users size={23} strokeWidth={2.4} color={GRAIN_COLORS.ink} />
              )}
              {t.key === 'chat' && (
                <MessageSquare size={23} strokeWidth={2.4} color={GRAIN_COLORS.ink} />
              )}
              {t.key === 'stats' && (
                <BarChart2 size={23} strokeWidth={2.4} color={GRAIN_COLORS.ink} />
              )}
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
    position: 'relative',
    flexDirection: 'row',
    height: 62,
    backgroundColor: GRAIN_COLORS.surfaceIvory,
    borderTopWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
  },
  tabIndicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: GRAIN_COLORS.tangerine,
    borderLeftWidth: GRAIN_BORDERS.primary,
    borderRightWidth: GRAIN_BORDERS.primary,
    borderColor: GRAIN_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 4,
    zIndex: 1,
  },
  tabActiveLine: {
    width: '60%',
    height: 3.5,
    borderRadius: 99,
    backgroundColor: GRAIN_COLORS.ink,
  },
});
