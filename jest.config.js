module.exports = {
  preset: '@react-native/jest-preset',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  setupFilesAfterEnv: [],
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|lucide-react-native|react-native-svg)/)',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^react-native-keychain$': '<rootDir>/tests/__mocks__/react-native-keychain.ts',
    '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  testPathIgnorePatterns: [
    '/node_modules/',
    '/android/',
    '/ios/',
    '/diagnostics/',
    '/SCIPL-OFFICE-PROJECT-REDISCOVERY/',
    '/SCIPL-OFFICE-FRONTEND-ENGINEERING-RESTART/',
    '/SCIPL-OFFICE-SPRINT-01-EXECUTIVE-HOME/',
    '/SCIPL-OFFICE-I18N-IMPLEMENTATION/',
  ],
  modulePathIgnorePatterns: [
    '<rootDir>/diagnostics/',
    '<rootDir>/SCIPL-OFFICE-PROJECT-REDISCOVERY/',
    '<rootDir>/SCIPL-OFFICE-FRONTEND-ENGINEERING-RESTART/',
    '<rootDir>/SCIPL-OFFICE-SPRINT-01-EXECUTIVE-HOME/',
    '<rootDir>/SCIPL-OFFICE-I18N-IMPLEMENTATION/',
  ],
};
