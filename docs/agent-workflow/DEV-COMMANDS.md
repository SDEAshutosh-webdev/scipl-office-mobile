# SCIPL Office — Development Command Reference

| Purpose | Command | Notes |
|---|---|---|
| **Metro Dev Server** | `npm start` (or `npm run start:reset`) | Reads `.env` via `babel.config.js` + `scripts/load-env.js` |
| **Android Development** | `npm run android` | Builds & launches debug APK on attached device/emulator |
| **Android Doctor** | `npm run doctor` | Checks Node, Java, Android SDK, ADB, Metro port |
| **Web Development** | `npm run web` | Starts Vite + `react-native-web` dev server (`WEB_HOST`/`WEB_PORT`) |
| **Web Production Build** | `npm run web:build` | Outputs `web/dist/` (`__DEV__ = false`; requires HTTPS `API_BASE_URL`) |
| **Type Checking** | `npm run typecheck` | Runs `tsc --noEmit` |
| **Linting** | `npm run lint` | Runs `eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"` |
| **Targeted Jest Tests** | `npx jest tests/unit/<file>.test.ts --no-coverage` | Fast targeted unit run |
| **Full Jest Suite** | `npm test -- --no-coverage` | Runs all Jest unit suites |
| **Android Debug & Release** | `cd android; .\gradlew.bat assembleDebug assembleRelease --max-workers=2` | Direct Gradle build |
