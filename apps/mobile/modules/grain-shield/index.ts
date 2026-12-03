import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

export interface InstalledAppInfo {
  packageName: string;
  label: string;
}

export interface NativeShieldModuleInterface {
  syncShieldState(
    blockedPackages: string[],
    passExpiresAtMs: number | null,
    floorExpiresAtMs: number | null,
    blockScreenJson: string
  ): Promise<void> | void;
  hasUsageStatsPermission(): boolean;
  openUsageStatsSettings(): void;
  hasOverlayPermission(): boolean;
  openOverlaySettings(): void;
  startMonitorService(): void;
  stopMonitorService(): void;
  getInstalledLaunchableApps(): InstalledAppInfo[];
  addListener?(
    eventName: 'onSafetyFloorRequested' | 'onOpenGrainRequested',
    listener: (payload: Record<string, unknown>) => void
  ): EventSubscription;
}

export const GrainShieldNative =
  requireOptionalNativeModule<NativeShieldModuleInterface>('GrainShield');

export function isGrainShieldNativeAvailable(): boolean {
  return GrainShieldNative !== null;
}

export async function syncShieldState(
  blockedPackages: string[],
  passExpiresAtMs: number | null,
  floorExpiresAtMs: number | null,
  blockScreenJson: string
): Promise<void> {
  if (!GrainShieldNative) return;
  await GrainShieldNative.syncShieldState(
    blockedPackages,
    passExpiresAtMs,
    floorExpiresAtMs,
    blockScreenJson
  );
}

export function hasUsageStatsPermission(): boolean {
  if (!GrainShieldNative) return false;
  return GrainShieldNative.hasUsageStatsPermission();
}

export function openUsageStatsSettings(): void {
  GrainShieldNative?.openUsageStatsSettings();
}

export function hasOverlayPermission(): boolean {
  if (!GrainShieldNative) return false;
  return GrainShieldNative.hasOverlayPermission();
}

export function openOverlaySettings(): void {
  GrainShieldNative?.openOverlaySettings();
}

export function startMonitorService(): void {
  GrainShieldNative?.startMonitorService();
}

export function stopMonitorService(): void {
  GrainShieldNative?.stopMonitorService();
}

export function getInstalledLaunchableApps(): InstalledAppInfo[] {
  if (!GrainShieldNative) return [];
  return GrainShieldNative.getInstalledLaunchableApps();
}
