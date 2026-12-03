const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo config plugin ensuring Android QUERY_ALL_PACKAGES (to pick user apps)
 * and Grain shield permissions are preserved during prebuild.
 */
function withGrainShield(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }

    const requiredPermissions = [
      'android.permission.PACKAGE_USAGE_STATS',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.QUERY_ALL_PACKAGES',
    ];

    for (const perm of requiredPermissions) {
      const exists = manifest['uses-permission'].some(
        (entry) => entry.$ && entry.$['android:name'] === perm
      );
      if (!exists) {
        manifest['uses-permission'].push({
          $: { 'android:name': perm },
        });
      }
    }

    if (!Array.isArray(manifest.queries)) {
      manifest.queries = [];
    }
    const hasLauncherQuery = manifest.queries.some(
      (query) =>
        Array.isArray(query.intent) &&
        query.intent.some(
          (intent) =>
            intent.action?.some(
              (a) => a.$?.['android:name'] === 'android.intent.action.MAIN'
            ) &&
            intent.category?.some(
              (c) => c.$?.['android:name'] === 'android.intent.category.LAUNCHER'
            )
        )
    );
    if (!hasLauncherQuery) {
      manifest.queries.push({
        intent: [
          {
            action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
            category: [
              { $: { 'android:name': 'android.intent.category.LAUNCHER' } },
            ],
          },
        ],
      });
    }

    return mod;
  });
}

module.exports = withGrainShield;
