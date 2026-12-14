const crypto = require('crypto');
const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const loadEnv = require('./scripts/load-env');

const env = loadEnv(__dirname, { override: true });
const envCacheHash = crypto
  .createHash('sha256')
  .update(String(env.API_BASE_URL || ''))
  .digest('hex')
  .slice(0, 12);

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = {
  cacheVersion: `api-${envCacheHash}`,
  resolver: {
    extraNodeModules: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
