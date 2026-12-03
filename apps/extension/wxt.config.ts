import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  imports: false,
  extensionApi: 'chrome',
  srcDir: '.',
  manifest: ({ browser }) => ({
    name: 'Grain',
    short_name: 'Grain',
    description:
      'Privacy-minimal social screen time & group accountability with a living Sand Clock.',
    version: '0.1.0',
    permissions: [
      'declarativeNetRequest',
      'declarativeNetRequestWithHostAccess',
      'storage',
      'alarms',
      'identity',
    ],
    host_permissions: ['*://*/*'],
    incognito: 'spanning',
    web_accessible_resources: [
      {
        resources: ['block.html', 'memes/*.webp'],
        matches: ['*://*/*'],
      },
    ],
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    ...(browser === 'safari'
      ? {
          browser_specific_settings: {
            safari: {
              strict_min_version: '16.4',
            },
          },
        }
      : {}),
  }),
});
