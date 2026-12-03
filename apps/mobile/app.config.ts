import type { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Grain',
  slug: 'grain',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'grain',
  userInterfaceStyle: 'light',
  backgroundColor: '#FAF7EE',
  primaryColor: '#FF5C00',
  newArchEnabled: true,
  android: {
    package: 'com.grain.app',
    adaptiveIcon: {
      backgroundColor: '#FAF7EE',
    },
    permissions: [
      'android.permission.PACKAGE_USAGE_STATS',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
      'android.permission.RECEIVE_BOOT_COMPLETED',
    ],
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [
          {
            scheme: 'grain',
            host: 'group-clock',
          },
          {
            scheme: 'grain',
            host: 'personal',
          },
          {
            scheme: 'grain',
            host: 'group-chat',
          },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  ios: {
    bundleIdentifier: 'com.grain.app',
    supportsTablet: false,
  },
  plugins: [
    '@react-native-google-signin/google-signin',
    '@react-native-firebase/app',
    '@react-native-firebase/messaging',
    'expo-haptics',
    [
      'expo-notifications',
      {
        color: '#FF5C00',
      },
    ],
    './modules/grain-shield/app.plugin.js',
  ],
  extra: {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
    googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
    googleAndroidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '',
  },
});
