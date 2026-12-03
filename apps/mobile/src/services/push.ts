import { Platform } from 'react-native';
import { NOTIFICATION_RATIONALE } from '@grain/shared';
import { getSupabaseClient } from './auth';

export const PUSH_PERMISSION_RATIONALE = NOTIFICATION_RATIONALE;

export type PushRouteHandler = (targetTab: 'chat' | 'group' | 'personal', requestId?: string) => void;

/**
 * Requests Android/iOS notification permissions (after the UI displays the
 * mandatory rationale: "Used to receive and approve group requests."), fetches
 * the FCM registration token, and syncs it to Supabase `device_tokens`.
 */
export async function registerPushToken(userId: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    const Notifications = await import('expo-notifications');

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('grain_group_requests', {
        name: 'Group Requests & Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== 'granted') {
      const asked = await Notifications.requestPermissionsAsync();
      finalStatus = asked.status;
    }
    if (finalStatus !== 'granted') {
      return null;
    }

    let token: string | null = null;
    try {
      const messagingMod = await import('@react-native-firebase/messaging');
      const messaging = messagingMod.default();
      await messaging.registerDeviceForRemoteMessages();
      token = await messaging.getToken();
    } catch {
      const deviceToken = await Notifications.getDevicePushTokenAsync();
      token = typeof deviceToken.data === 'string' ? deviceToken.data : null;
    }

    if (token) {
      await syncTokenToSupabase(userId, token);
    }
    return token;
  } catch {
    return null;
  }
}

export async function syncTokenToSupabase(userId: string, token: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';
  await client.from('device_tokens').upsert(
    {
      user_id: userId,
      platform,
      token,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'token' }
  );
}

/**
 * Subscribes to foreground & background notification taps and FCM token
 * refreshes, routing Focus-Hour / Vote card alerts directly to Tab 3 (Chat).
 */
export function setupPushListeners(
  userId: string,
  onRoute: PushRouteHandler
): () => void {
  if (Platform.OS === 'web') return () => {};

  const unsubscribers: Array<() => void> = [];

  void (async () => {
    try {
      const Notifications = await import('expo-notifications');
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });

      const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = (response.notification.request.content.data ?? {}) as Record<string, unknown>;
        const requestId = typeof data.requestId === 'string' ? data.requestId : undefined;
        onRoute('chat', requestId);
      });
      unsubscribers.push(() => responseSub.remove());
    } catch {
      // Ignore if expo-notifications unavailable
    }

    try {
      const messagingMod = await import('@react-native-firebase/messaging');
      const messaging = messagingMod.default();

      const unsubToken = messaging.onTokenRefresh((freshToken: string) => {
        void syncTokenToSupabase(userId, freshToken);
      });
      unsubscribers.push(unsubToken);

      const unsubOpened = messaging.onNotificationOpenedApp((remoteMessage) => {
        const data = remoteMessage?.data ?? {};
        const requestId = typeof data.requestId === 'string' ? data.requestId : undefined;
        onRoute('chat', requestId);
      });
      unsubscribers.push(unsubOpened);

      const initialMsg = await messaging.getInitialNotification();
      if (initialMsg) {
        const data = initialMsg.data ?? {};
        const requestId = typeof data.requestId === 'string' ? data.requestId : undefined;
        onRoute('chat', requestId);
      }
    } catch {
      // Native Firebase messaging unavailable in web/unlinked test runtime
    }
  })();

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}
