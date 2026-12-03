import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@grain/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
      'react-native': path.resolve(__dirname, 'test/mocks/react-native.ts'),
      'expo-modules-core': path.resolve(__dirname, 'test/mocks/expo-modules-core.ts'),
      'expo-constants': path.resolve(__dirname, 'test/mocks/expo-constants.ts'),
      '@react-native-async-storage/async-storage': path.resolve(
        __dirname,
        'test/mocks/async-storage.ts'
      ),
    },
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
