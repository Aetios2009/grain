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
