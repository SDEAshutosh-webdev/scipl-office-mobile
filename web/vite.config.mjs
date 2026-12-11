import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const isDev = mode !== 'production';

  return {
    root: path.resolve(__dirname),
    plugins: [react()],
    resolve: {
      extensions: [
        '.web.tsx',
        '.web.ts',
        '.web.jsx',
        '.web.js',
        '.tsx',
        '.ts',
        '.jsx',
        '.js',
        '.json',
      ],
      alias: [
        { find: /^react-native$/, replacement: 'react-native-web' },
        {
          find: 'react-native-keychain',
          replacement: path.resolve(__dirname, 'shims/react-native-keychain.web.ts'),
        },
        { find: '@', replacement: path.resolve(__dirname, '../src') },
      ],
    },
    optimizeDeps: {
      rolldownOptions: {
        resolve: {
          extensions: [
            '.web.tsx',
            '.web.ts',
            '.web.jsx',
            '.web.js',
            '.tsx',
            '.ts',
            '.jsx',
            '.js',
            '.json',
          ],
        },
      },
    },
    define: {
      __DEV__: JSON.stringify(isDev),
      'process.env.API_BASE_URL': JSON.stringify(process.env.API_BASE_URL),
      'process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC': JSON.stringify(undefined),
      global: 'globalThis',
    },
    server: {
      port: 3000,
      host: 'localhost',
    },
    build: {
      outDir: path.resolve(__dirname, 'dist'),
      emptyOutDir: true,
    },
  };
});
