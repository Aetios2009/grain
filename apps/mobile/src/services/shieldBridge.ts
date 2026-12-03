import { Platform } from 'react-native';
import { DEFAULT_SUGGESTED_ANDROID_APPS, type BlockScreenItem } from '@grain/shared';
import {
  GrainShieldNative,
  getInstalledLaunchableApps as nativeGetApps,
  hasOverlayPermission as nativeHasOverlay,
  hasUsageStatsPermission as nativeHasUsage,
  isGrainShieldNativeAvailable,
  openOverlaySettings as nativeOpenOverlay,
  openUsageStatsSettings as nativeOpenUsage,
  startMonitorService as nativeStartMonitor,
  stopMonitorService as nativeStopMonitor,
  syncShieldState as nativeSyncShieldState,
  type InstalledAppInfo,
} from '../../modules/grain-shield';

export type { InstalledAppInfo };

export interface NativeBlockScreenPayload extends BlockScreenItem {
  isInGroup: boolean;
  floorUsedToday: boolean;
}

export const shieldBridge = {
  isNativeAvailable(): boolean {
    return Platform.OS === 'android' && isGrainShieldNativeAvailable();
  },

  async syncShieldState(params: {
    blockedPackages: string[];
    passExpiresAtMs: number | null;
    floorExpiresAtMs: number | null;
    blockScreen: NativeBlockScreenPayload;
  }): Promise<void> {
    if (!this.isNativeAvailable()) return;
    await nativeSyncShieldState(
      params.blockedPackages,
      params.passExpiresAtMs,
      params.floorExpiresAtMs,
      JSON.stringify(params.blockScreen)
    );
  },

  hasUsageStatsPermission(): boolean {
    if (!this.isNativeAvailable()) return false;
    return nativeHasUsage();
  },

  openUsageStatsSettings(): void {
    if (!this.isNativeAvailable()) return;
    nativeOpenUsage();
  },

  hasOverlayPermission(): boolean {
    if (!this.isNativeAvailable()) return false;
    return nativeHasOverlay();
  },

  openOverlaySettings(): void {
    if (!this.isNativeAvailable()) return;
    nativeOpenOverlay();
  },

  startMonitorService(): void {
    if (!this.isNativeAvailable()) return;
    nativeStartMonitor();
  },

  stopMonitorService(): void {
    if (!this.isNativeAvailable()) return;
    nativeStopMonitor();
  },

  getInstalledLaunchableApps(): InstalledAppInfo[] {
    if (this.isNativeAvailable()) {
      const nativeList = nativeGetApps();
      if (nativeList.length > 0) return nativeList;
    }
    return DEFAULT_SUGGESTED_ANDROID_APPS.map((a) => ({
      packageName: a.packageName,
      label: a.label,
    }));
  },

  mergeAndFilterApps(
    installedApps: InstalledAppInfo[],
    selectedPackages: string[],
    searchQuery: string
  ): InstalledAppInfo[] {
    const byPackage = new Map<string, InstalledAppInfo>();
    for (const app of installedApps) {
      if (!byPackage.has(app.packageName)) {
        byPackage.set(app.packageName, app);
      }
    }
    for (const pkg of selectedPackages) {
      if (!byPackage.has(pkg)) {
        const known = DEFAULT_SUGGESTED_ANDROID_APPS.find(
          (a) => a.packageName === pkg
        );
        byPackage.set(pkg, {
          packageName: pkg,
          label: known ? known.label : pkg,
        });
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const selectedSet = new Set(selectedPackages);
    return Array.from(byPackage.values())
      .filter(
        (app) =>
          !q ||
          app.label.toLowerCase().includes(q) ||
          app.packageName.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const aSelected = selectedSet.has(a.packageName);
        const bSelected = selectedSet.has(b.packageName);
        if (aSelected !== bSelected) return aSelected ? -1 : 1;
        return a.label.localeCompare(b.label);
      });
  },

  subscribeToEvents(handlers: {
    onSafetyFloorRequested?: (expiresAtMs: number) => void;
    onOpenGrainRequested?: (route: string) => void;
  }): () => void {
    if (!this.isNativeAvailable() || !GrainShieldNative?.addListener) {
      return () => {};
    }
    const subFloor = GrainShieldNative.addListener('onSafetyFloorRequested', (payload) => {
      const expiresAtMs =
        typeof payload.expiresAtMs === 'number'
          ? payload.expiresAtMs
          : Date.now() + 300_000;
      handlers.onSafetyFloorRequested?.(expiresAtMs);
    });
    const subOpen = GrainShieldNative.addListener('onOpenGrainRequested', (payload) => {
      const route = typeof payload.route === 'string' ? payload.route : 'grain://group-clock';
      handlers.onOpenGrainRequested?.(route);
    });
    return () => {
      subFloor.remove();
      subOpen.remove();
    };
  },
};
