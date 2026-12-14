const loadEnv = require('./scripts/load-env');

loadEnv(__dirname, { override: !process.env.JEST_WORKER_ID });

const isReleaseBundle =
  !process.env.JEST_WORKER_ID &&
  (process.env.NODE_ENV === 'production' || process.env.BABEL_ENV === 'production');

if (!process.env.JEST_WORKER_ID) {
  loadEnv.validateApiBaseUrl(process.env.API_BASE_URL, isReleaseBundle);
}

function inlineAllowedEnvVars({ types: t }) {
  const ALLOWED_ENV_KEYS = new Set([
    'API_BASE_URL',
    'API_TIMEOUT_MS',
    'APP_NAME',
    'APP_VERSION',
    'DEFAULT_TIMEZONE',
    'APP_DEEP_LINK_SCHEME',
    'APP_WEB_ORIGIN',
    'ENABLE_NATIVE_STORAGE_DIAGNOSTIC',
  ]);
  return {
    visitor: {
      MemberExpression(path) {
        if (process.env.JEST_WORKER_ID) {
          return;
        }
        if (
          path.get('object').matchesPattern('process.env') &&
          t.isIdentifier(path.node.property) &&
          ALLOWED_ENV_KEYS.has(path.node.property.name)
        ) {
          const val = process.env[path.node.property.name];
          path.replaceWith(
            val === undefined ? t.identifier('undefined') : t.stringLiteral(String(val))
          );
        }
      },
    },
  };
}

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    inlineAllowedEnvVars,
    [
      'module-resolver',
      {
        root: ['./src'],
        alias: {
          '@': './src',
        },
        extensions: ['.ios.js', '.android.js', '.js', '.ts', '.tsx', '.json'],
      },
    ],
  ],
};
