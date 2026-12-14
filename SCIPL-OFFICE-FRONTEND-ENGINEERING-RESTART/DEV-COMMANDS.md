# SCIPL Office — Development Command Reference

| Purpose | Command | Notes |
|---|---|---|
| **Metro Dev Server** | `npm start` (or `npm run start:reset`) | Reads `.env` via `babel.config.js` + `scripts/load-env.js` |
| **Android Development** | `npm run android` | Builds & launches debug APK on attached device/emulator |
| **Android Doctor** | `npm run doctor` | Checks Node, Java, Android SDK, ADB, Metro port |
| **Web Development** | `npm run web` | Starts Vite + `react-native-web` dev server (`WEB_HOST`/`WEB_PORT`) |
| **Web Production Build** | `npm run web:build` | Outputs `web/dist/` (`__DEV__ = false`) |
| **Dev Mock Login** | Set `ENABLE_DEV_MOCK_LOGIN=true` & `DEV_MOCK_LOGIN_PHONE=9999999999` in `.env` | `__DEV__` only; never sent to backend or stored in Keychain |
| **Optional UI Preview** | Set `ENABLE_DEV_UI_PREVIEW=true` in `.env` | `__DEV__` only; presentation-only sample data (disabled by default) |
| **Type Checking** | `npm run typecheck` | Runs `tsc --noEmit` |
| **Linting** | `npm run lint` | Runs `eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"` |
| **Targeted Jest Tests** | `npx jest tests/unit/<file>.test.ts --no-coverage` | Fast targeted unit run |
| **Full Jest Suite** | `npm test -- --no-coverage` | Runs all Jest unit suites |
| **Android Debug & Release** | `cd android; .\gradlew.bat assembleDebug assembleRelease --max-workers=2` | Direct Gradle build |
