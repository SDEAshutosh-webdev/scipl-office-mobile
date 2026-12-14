module.exports = {
  preset: '@react-native/jest-preset',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  setupFilesAfterEnv: [],
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation)/)',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^react-native-keychain$': '<rootDir>/tests/__mocks__/react-native-keychain.ts',
  },
  testPathIgnorePatterns: [
    '/node_modules/',
    '/android/',
    '/ios/',
    '/SCIPL-OFFICE-PROJECT-REDISCOVERY/',
    '/SCIPL-OFFICE-FRONTEND-ENGINEERING-RESTART/',
    '/SCIPL-OFFICE-SPRINT-01-EXECUTIVE-HOME/',
  ],
  modulePathIgnorePatterns: [
    '<rootDir>/SCIPL-OFFICE-PROJECT-REDISCOVERY/',
    '<rootDir>/SCIPL-OFFICE-FRONTEND-ENGINEERING-RESTART/',
    '<rootDir>/SCIPL-OFFICE-SPRINT-01-EXECUTIVE-HOME/',
  ],
};
