import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const loadEnv = require(path.join(rootDir, 'scripts', 'load-env.js'));

export default defineConfig(({ command, mode }) => {
  loadEnv(rootDir, { override: true });
  const isDev = command === 'serve' && mode === 'development';
  const webHost = process.env.WEB_HOST || 'localhost';
  const webPort = Number(process.env.WEB_PORT) || 3000;

  const envValues = {
    API_BASE_URL: process.env.API_BASE_URL,
    API_TIMEOUT_MS: process.env.API_TIMEOUT_MS,
    APP_NAME: process.env.APP_NAME,
    APP_VERSION: process.env.APP_VERSION,
    DEFAULT_TIMEZONE: process.env.DEFAULT_TIMEZONE,
    APP_DEEP_LINK_SCHEME: process.env.APP_DEEP_LINK_SCHEME,
    APP_WEB_ORIGIN: process.env.APP_WEB_ORIGIN,
    ENABLE_DEV_MOCK_LOGIN: process.env.ENABLE_DEV_MOCK_LOGIN,
    DEV_MOCK_LOGIN_PHONE: process.env.DEV_MOCK_LOGIN_PHONE,
    ENABLE_DEV_UI_PREVIEW: process.env.ENABLE_DEV_UI_PREVIEW,
    ENABLE_NATIVE_STORAGE_DIAGNOSTIC: undefined,
  };

  return {
    root: path.resolve(__dirname),
    plugins: [
      {
        name: 'inject-scipl-env',
        enforce: 'pre',
        transform(code, id) {
          if (!id.includes(`${path.sep}src${path.sep}`) && !id.includes('/src/')) {
            return null;
          }
          let transformed = code.replace(/\b__DEV__\b/g, JSON.stringify(isDev));
          for (const [key, val] of Object.entries(envValues)) {
            const pattern = new RegExp(`process\\.env\\.${key}\\b`, 'g');
            transformed = transformed.replace(
              pattern,
              val === undefined ? 'undefined' : JSON.stringify(String(val))
            );
          }
          return transformed === code ? null : { code: transformed, map: null };
        },
      },
      react(),
      {
        name: 'watch-root-env',
        configureServer(server) {
          const envFiles = [path.join(rootDir, '.env'), path.join(rootDir, '.env.local')];
          server.watcher.add(envFiles);
          const onEnvChange = (changedPath) => {
            if (envFiles.includes(path.resolve(changedPath))) {
              server.restart();
            }
          };
          server.watcher.on('change', onEnvChange);
          server.watcher.on('add', onEnvChange);
        },
      },
    ],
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
      'process.env.API_TIMEOUT_MS': JSON.stringify(process.env.API_TIMEOUT_MS),
      'process.env.APP_NAME': JSON.stringify(process.env.APP_NAME),
      'process.env.APP_VERSION': JSON.stringify(process.env.APP_VERSION),
      'process.env.DEFAULT_TIMEZONE': JSON.stringify(process.env.DEFAULT_TIMEZONE),
      'process.env.APP_DEEP_LINK_SCHEME': JSON.stringify(process.env.APP_DEEP_LINK_SCHEME),
      'process.env.APP_WEB_ORIGIN': JSON.stringify(process.env.APP_WEB_ORIGIN),
      'process.env.ENABLE_DEV_MOCK_LOGIN': JSON.stringify(process.env.ENABLE_DEV_MOCK_LOGIN),
      'process.env.DEV_MOCK_LOGIN_PHONE': JSON.stringify(process.env.DEV_MOCK_LOGIN_PHONE),
      'process.env.ENABLE_DEV_UI_PREVIEW': JSON.stringify(process.env.ENABLE_DEV_UI_PREVIEW),
      'process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC': JSON.stringify(undefined),
      global: 'globalThis',
    },
    server: {
      port: webPort,
      host: webHost,
    },
    build: {
      outDir: path.resolve(__dirname, 'dist'),
      emptyOutDir: true,
    },
  };
});
