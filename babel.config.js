function inlineAllowedEnvVars({ types: t }) {
  const ALLOWED_ENV_KEYS = new Set(['USE_MOCK_API', 'API_BASE_URL']);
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
          'react-native/asset-registry': './node_modules/react-native/Libraries/Image/AssetRegistry.js',
        },
        extensions: ['.ios.js', '.android.js', '.js', '.ts', '.tsx', '.json'],
      },
    ],
  ],
};
