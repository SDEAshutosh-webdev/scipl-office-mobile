# SCIPL Office — Native Build Failure & Recovery Investigation Report

## 1. Executive Summary & Build Health Verdict

- **Build Health Status:** **FAIL / BLOCKED**
- **Android Debug Direct Gradle:** **PASS** (`BUILD SUCCESSFUL in 1m 5s`, generated `android/app/build/outputs/apk/debug/app-debug.apk` [143.8 MB])
- **Android Release Direct Gradle:** **FAIL** (`:app:createBundleReleaseJsAndAssets` failed due to Metro module resolution error)
- **Node CLI Build Runner (`npm run android:apk`):** **FAIL** (Aborts immediately at prerequisite validation due to `java -version` stdout capture defect)
- **iOS Build:** **BLOCKED / PENDING** (Windows 11 host environment; macOS and Xcode required)

---

## 2. Root Cause Analysis & Evidence

Our multi-phase native build investigation revealed **two distinct root causes** affecting different layers of the build system.

### Build Defect 1: JavaScript Metro Bundling Failure (`:app:createBundleReleaseJsAndAssets`)

- **Classification:** P1 — Build Blocker (Release build and runtime bundling failure)
- **Failing Command:** `cd android; .\gradlew assembleRelease --no-daemon` and `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output test.bundle`
- **Exit Code:** `1`
- **First Actionable Error:**
  ```text
  error Unable to resolve module @/engines/feedback/feedback.service from C:\Users\ashutosh.chikhalkar\Desktop\proapp\src\app\App.tsx: @/engines/feedback/feedback.service could not be found within the project or in these directories:
    node_modules
     6 | import { ThemeProvider } from '@/design-system/themes/ThemeContext';
     7 | import { Toast } from '@/design-system/components/Toast';
  >  8 | import { useFeedbackStore } from '@/engines/feedback/feedback.service';
       |                                   ^
     9 | import { RootNavigator } from '@/navigation/RootNavigator';
  ```
- **Affected Files:**
  - `babel.config.js`
  - `tsconfig.json`
  - 44 source files across `src/` using `@/` path alias
- **Root Cause Analysis:**
  - `tsconfig.json` specifies `"paths": { "@/*": ["src/*"] }`.
  - TypeScript compiler (`tsc --noEmit`) validates and passes with 0 errors because it reads `tsconfig.json`.
  - Jest passes (16 suites, 62 tests) because Jest's module resolver is properly configured.
  - However, `babel.config.js` only contains `presets: ['module:@react-native/babel-preset']` and has **no path alias resolution plugin** (`babel-plugin-module-resolver`).
  - Metro Bundler does not read TypeScript path mappings natively. When Metro attempts to resolve `@/engines/feedback/feedback.service`, it searches `node_modules/@/...` and aborts.
  - In Android Debug builds, the native build succeeds (`assembleDebug`) only because the JavaScript bundle is not statically packaged during compilation; it is requested over HTTP from the Metro dev server at runtime. As soon as the app connects to Metro, or when building a Release APK, the application crashes immediately with this red-screen error.
- **Proposed Correction:**
  Configure Babel to resolve `@/` to `./src/` using `babel-plugin-module-resolver` in `babel.config.js`:
  ```javascript
  module.exports = {
    presets: ['module:@react-native/babel-preset'],
    plugins: [
      [
        'module-resolver',
        {
          root: ['./src'],
          alias: {
            '@': './src',
          },
          extensions: ['.ts', '.tsx', '.js', '.json'],
        },
      ],
    ],
  };
  ```
- **Regression Risk:** Very Low. Only affects module resolution; aligns Metro with the already passing TypeScript configuration.

---

### Build Defect 2: CLI Diagnostic & Runner Stream Capture Defect (`scripts/build-apk.mjs`)

- **Classification:** P1 — Build Blocker (Developer Workflow)
- **Failing Command:** `npm run android:apk` / `node scripts/build-apk.mjs`
- **Exit Code:** `1`
- **Output:**
  ```text
  ╔═══════════════════════════════════════════════════════════════════════════╗
  ║                 SCIPL Office Android Debug APK Builder                    ║
  ║               (CLI APK build without emulator requirement)                ║
  ╚═══════════════════════════════════════════════════════════════════════════╝

  1. Validating build prerequisites...
  FAIL: Java executable not found on PATH. JDK 17 is required.
  ```
- **Affected Files:**
  - `scripts/common.mjs` (lines 46–60)
  - `scripts/build-apk.mjs` (lines 38–42)
  - `scripts/doctor.mjs` (lines 44–48)
- **Root Cause Analysis:**
  - `scripts/common.mjs` defines `execSafe(cmd)` as:
    ```javascript
    export function execSafe(cmd, options = {}) {
      try {
        return execSync(cmd, {
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'pipe'],
          timeout: 30000,
          ...options,
        }).trim();
      } catch (err) {
        if (err.stdout) return err.stdout.toString().trim();
        return '';
      }
    }
    ```
  - In standard JVM runtimes (Oracle JDK 17, OpenJDK), `java -version` writes its banner to **`stderr` (FD 2)**, producing 0 bytes on `stdout` (FD 1).
  - Calling `execSync('java -version', { stdio: ['pipe', 'pipe', 'pipe'] })` returns an empty string `""` on success.
  - In `scripts/build-apk.mjs`:
    ```javascript
    const javaVer = execSafe('java -version');
    if (!javaVer) {
      console.error(`${colors.red}FAIL: Java executable not found on PATH. JDK 17 is required.${colors.reset}`);
      return { success: false, exitCode: 1 };
    }
    ```
  - Because `javaVer === ""`, `!javaVer` evaluates to `true`, and the runner immediately exits with code 1 before Gradle is ever invoked.
  - Similarly, in `scripts/doctor.mjs`, this caused `Runtime: Unknown (React Native 0.78 targets JDK 17)`.
  - Direct execution of Java confirmed JDK 17 is fully operational on PATH (`java.exe` v17.0.12 at `C:\Users\ashutosh.chikhalkar\Java\jdk-17.0.12\bin\java.exe`).
- **Proposed Correction:**
  Update `execSafe` or check `2>&1` or capture `stderr` when executing `java -version`:
  ```javascript
  const javaVer = execSafe(IS_WINDOWS ? 'java -version 2>&1' : 'java -version 2>&1');
  ```
  Or enhance `execSafe` to return combined output or fallback to `stderr` when `stdout` is empty.
- **Regression Risk:** Zero. Only affects developer diagnostic/runner scripts.

---

## 3. Environment & Native Toolchain Audit

| Component | Target / Required | Actual Local Environment | Status | Evidence / Notes |
|---|---|---|---|---|
| Operating System | Windows 11 (x64) | Windows 11 Enterprise (10.0.26200) | PASS | Supported |
| Node.js | >= 20.x | v24.13.0 | PASS | Compatible with RN 0.78 |
| npm | >= 10.x | v11.6.2 | PASS | Clean package-lock.json |
| Java / JDK | JDK 17 | Oracle JDK 17.0.12 (`C:\Users\ashutosh.chikhalkar\Java\jdk-17.0.12`) | PASS | Gradle Daemon verified on Java 17 |
| Android SDK | SDK 35 | `C:\Users\ashutosh.chikhalkar\AppData\Local\Android\Sdk` | PASS | Build tools 35.0.0, Compile SDK 35 |
| Android NDK | 27.1.12297006 | Installed in SDK ndk directory | PASS | CMake compiled C++ modules |
| Gradle | 8.11.1 | 8.11.1 via Gradle Wrapper | PASS | Wrapper verified |
| Android Gradle Plugin | 8.7.3 | 8.7.3 | PASS | Android application plugin 8.7.3 |
| Kotlin | 2.0.21 | 2.0.21 | PASS | Kotlin Android plugin verified |
| React Native | 0.78.0 | 0.78.0 (Bare CLI) | PASS | New Architecture & Hermes enabled |
| React | 19.0.0 | 19.0.0 | PASS | Bundled with RN 0.78 |
| Windows LongPaths | Enabled (1) | Disabled (0) | WARNING | Registry `LongPathsEnabled = 0`. While CMake compiled successfully in this run, long nested paths in Fabric C++ can trigger MAX_PATH exceptions. |
| Connected Device | Physical / Emulator | `HA2392P0` (Lenovo TB330XUP Android Tablet) | PASS | Device connected & authorized via ADB |
| iOS Toolchain | macOS / Xcode | Not Available (Windows host) | BLOCKED | Explicitly pending macOS environment |

---

## 4. Minimal Build Recovery Plan

| Issue | Root Cause | Evidence | Proposed Correction | Affected Files | Regression Risk |
|---|---|---|---|---|---|
| Release build fails at `:app:createBundleReleaseJsAndAssets` | Metro bundler cannot resolve `@/` path alias | Stack trace: `Unable to resolve module @/engines/feedback/feedback.service from src/app/App.tsx:8` | Add `babel-plugin-module-resolver` to `babel.config.js` | `babel.config.js`, `package.json` | None (matches tsconfig paths) |
| `npm run android:apk` aborts before Gradle execution | `execSafe('java -version')` captures stdout, but Java prints to stderr | `execSync('java -version')` returns empty string `""` | Redirect stderr: `'java -version 2>&1'` in `build-apk.mjs` and `doctor.mjs` | `scripts/build-apk.mjs`, `scripts/doctor.mjs` | None |
| Potential C++ CMake build failure on Windows | Windows MAX_PATH (260 chars) limit active | Registry `LongPathsEnabled = 0` | Set `LongPathsEnabled = 1` in Windows Registry | Windows Registry HKLM | None |

---

## 5. Verification Commands & Exit Status

1. **TypeScript Type Check:**
   - Command: `npx tsc --noEmit`
   - Exit Code: `0`
   - Result: 0 compilation errors across 100% of files.
2. **ESLint Static Analysis:**
   - Command: `npm run lint`
   - Exit Code: `0`
   - Result: 0 lint errors.
3. **Jest Unit & Integration Tests:**
   - Command: `npm test`
   - Exit Code: `0`
   - Result: 16 test suites passed, 62 tests passed.
4. **Android Debug APK Build (Direct Gradle):**
   - Command: `cd android; .\gradlew assembleDebug --no-daemon`
   - Exit Code: `0`
   - Result: `BUILD SUCCESSFUL in 1m 5s`. Generated `app-debug.apk` (143.8 MB).
5. **Android Release APK Build (Direct Gradle):**
   - Command: `cd android; .\gradlew assembleRelease --no-daemon`
   - Exit Code: `1`
   - Result: Failed at `:app:createBundleReleaseJsAndAssets` due to `@/` alias resolution in Metro.
