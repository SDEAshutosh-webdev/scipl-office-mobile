# SCIPL Office — React Native Upgrade Compatibility Plan (Phase 2)

**Current Baseline:** React Native `0.78.0` (Bare Community CLI, New Architecture / Fabric + TurboModules enabled, Hermes)  
**Target Evaluation:** Actively Supported Releases (**React Native `0.87.x` and `0.88.x`**)  
**Status:** Planning Deliverable Only (No upgrade executed in Phase 2)

---

## 1. Support Schedule Assessment (Rejecting 0.76 LTS / 0.79)

Per the official React Native release & support policy (`react-native-community/releases` `SUPPORT.md`):
- React Native maintains a rolling support window covering the **latest 3 minor series** (`Active` and `End of Cycle`).
- There is **no** long-term support (LTS) designation for `0.76.x`; both `0.76.x` and `0.79.x` (as well as the current `0.78.0`) are **Unsupported** and no longer receive security or regression patches.
- **Actively Supported Targets Evaluated:**
  - **React Native `0.87.x`** (Branch cut July 6, 2026; Released August 11, 2026 — Active): Introduces Strict TypeScript API as default, Metro `0.87`, experimental SwiftPM support on iOS, and AGP 9 baseline compatibility.
  - **React Native `0.88.x`** (Branch cut September 7, 2026; Released October 15, 2026 — **Active / Latest Stable**): Updates React to `19.3.0`, adds iOS `SceneDelegate` lifecycle support, W3C EventTarget web-based event dispatching, hardened SwiftPM scripts, and direct `ArrayBuffer` support for Java TurboModules.

**Recommended Target:** **React Native `0.88.x` (Latest Stable)** (with `0.87.x` as the fallback if any third-party native module lags on `SceneDelegate` or React `19.3.0`).  
*Note:* Moving from `0.78.0` to `0.88.x` will also eliminate the current `@react-native/metro-config@0.88.1` / `react-native@0.78.0` version skew that necessitated the `react-native/asset-registry` Babel/Metro alias.

---

## 2. Dependency & Native Toolchain Compatibility Matrix

| Component / Package | Current (`0.78.0`) | Target (`0.87.x`) | Target (`0.88.x` Recommended) | Migration Risk & Action |
| :--- | :--- | :--- | :--- | :--- |
| `react-native` | `0.78.0` | `0.87.x` | `0.88.x` | Use React Native Upgrade Helper (`rn-diff-purge`) for native templates. |
| `react` | `19.0.0` | `19.x` | `19.3.0` | Align `@types/react` and `react-test-renderer` to exact matching React 19 minor. |
| **Hermes** | Bundled (`0.78.0`) | Bundled (`0.87.x`) | Bundled (`0.88.x`) | Mandatory & enabled; verify `hermes-android` and iOS Hermes pods via `Podfile`. |
| **Metro / Babel** | `@react-native/metro-config@0.88.1`, `@react-native/babel-preset@0.88.1` | `0.87.x` | `0.88.x` | Remove temporary `react-native/asset-registry` alias once `react-native` >= `0.80` exports it natively. |
| `@react-navigation/native`, `native-stack`, `bottom-tabs` | `^7.0.14` | `^7.x` | `^7.x` | Compatible with New Architecture & React 19. |
| `react-native-screens` | `^3.35.0` | Upgrade to `^4.x` | Upgrade to `^4.x` | **Required:** `3.35.0` Fabric C++ headers are incompatible with RN 0.87/0.88; upgrade to 4.x matching RN 0.88. |
| `react-native-safe-area-context` | `^5.1.0` | `^5.x` | `^5.x` | Pure TurboModule; verify latest `5.x` patch for Fabric headers. |
| `react-native-svg` | `15.15.5` | `15.15.x+` | `15.15.x+` | Fabric-compatible; verify codegen after upgrade. |
| **Node.js** | `v24.13.0` (verified) | `>= 22.13.0` | `>= 22.13.0` | Local environment (`v24.13.0`) already satisfies minimum. |
| **JDK** | Oracle JDK `17.0.12` | JDK `17` | JDK `17` | Local environment (`17.0.12`) already satisfies minimum. |
| **Gradle / AGP** | Gradle `8.11.1`, AGP `8.7.3` | Gradle `8.13+` / AGP `8.9+` or `9.x` | Gradle `8.13+` / AGP `8.9+` or `9.x` | If adopting AGP 9, follow RN 0.87/0.88 template flags (`android.builtInKotlin=false` if required). |
| **Kotlin** | `2.0.21` | `2.0+` (2.1.x) | `2.0+` (2.1.x) | Update `kotlinVersion` in `android/build.gradle` per RN 0.88 template. |
| **Android SDK / NDK** | `compileSdk 35`, `targetSdk 35`, `minSdk 24`, NDK `27.1.12297006` | `compileSdk 35/36`, `minSdk 24+`, NDK `27.x` | `compileSdk 35/36`, `minSdk 24+`, NDK `27.x` | Verify CMake + Fabric C++ compilation with Windows `LongPathsEnabled = 1`. |
| **iOS Deployment Target & Xcode** | `min_ios_version_supported` (`15.1`), Xcode (pending macOS) | iOS `15.1+`, Xcode `26.0+` | iOS `15.1+`, Xcode `26.0+` | Adopt `SceneDelegate` in `AppDelegate` for 0.88; verify CocoaPods / optional SwiftPM on macOS. |

---

## 3. Planned Native Libraries Compatibility (Audio, Haptic, Biometric, Secure Storage)

*Note: Native engines/libraries are NOT installed in Phase 2. Below is the pre-implementation verification matrix for Phase 3+:*

| Capability | Planned Library | RN `0.87.x` / `0.88.x` New Architecture Status | Verification / Action Required |
| :--- | :--- | :--- | :--- |
| **Secure Storage** | `react-native-keychain` (`^9.x` / `^10.x`) | TurboModule / New Architecture supported | Verify Android Keystore + iOS Keychain on physical devices; remove in-memory fallback in release. |
| **Biometrics** | `react-native-biometrics` (`^3.x`) or `expo-local-authentication`-free TurboModule alternative | Interop / TurboModule (verify `androidx.biometric:biometric`) | Test `BiometricPrompt` on Android 14+ and `LocalAuthentication` on iOS; keep fail-closed production guard. |
| **Haptics** | `react-native-haptic-feedback` (`^2.x`) | Compatible via New Architecture interop / TurboModule | Verify physical vibration on Android & iOS Taptic Engine. |
| **Audio Feedback** | **Avoid** legacy `react-native-sound` (unmaintained for Fabric) | Incompatible / Legacy Bridge | Use `react-native-nitro-sound` or a minimal custom TurboModule wrapping Android `SoundPool`/`MediaPlayer` and iOS `AVAudioPlayer` for bundled `.aac` assets. |

---

## 4. Migration Strategy & Rollback Procedure

### Migration Strategy (Dedicated Upgrade PR)
1. **Pre-Upgrade Tag & Branch:** Create a clean git tag (`pre-rn-0.88-upgrade`) from the approved Phase 2 baseline.
2. **Template Diff Application:** Apply `rn-diff-purge` changes from `0.78.0` -> `0.88.x` across `android/build.gradle`, `android/app/build.gradle`, `android/gradle.properties`, `MainApplication.kt`, `ios/Podfile`, and `ios/SCIPLOffice/AppDelegate.swift` (including `SceneDelegate` if targeting `0.88.x`).
3. **Package Alignment:** Bump `react-native`, `react`, `react-test-renderer`, `@react-native/babel-preset`, `@react-native/metro-config`, `@react-native/community-cli`, and `react-native-screens` (`^4.x`) in a single lockfile update.
4. **Babel/Metro Cleanup:** Remove the `react-native/asset-registry` alias from `babel.config.js` and `metro.config.js` once `react-native` `0.88.x` resolves it natively.
5. **Strict Verification Gate:** Run `typecheck`, `lint`, `jest`, Metro production bundle, Android `assembleDebug`, Android `assembleRelease`, and iOS `xcodebuild`.

### Rollback Procedure
- If native C++ codegen, `react-native-screens`, or Gradle build fails unrecoverably:
  1. `git checkout pre-rn-0.88-upgrade`
  2. Delete `node_modules`, `android/.gradle`, `android/app/.cxx`, `ios/Pods`, and `ios/build`
  3. Restore lockfile via `npm ci` and `bundle exec pod install` (macOS)
  4. Verify baseline build health with `npm test` and `npm run android:apk`.

---

## 5. Android & iOS Verification Plan

- **Android (Windows/Linux/macOS):**
  - Clean `.gradle` / `.cxx` caches; run `npm run doctor`
  - Run `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output diagnostics/upgrade-test.bundle`
  - Run `cd android && ./gradlew assembleDebug assembleRelease --no-daemon`
  - Install both Debug and Release APKs on physical Samsung Galaxy S23 (`SM-S911B`) and Lenovo tablet (`TB330XUP`); verify `Running "SCIPLOffice"`, Hermes startup, Fabric rendering, navigation transitions (`react-native-screens` 4.x), and zero red screens.
- **iOS (macOS + Xcode 26.0+ Required):**
  - Run `cd ios && bundle exec pod install --repo-update`
  - Build Debug and Release schemes via `xcodebuild` for iOS Simulator and physical iPhone
  - Verify `SceneDelegate` lifecycle, Hermes bytecode loading, Fabric view mounting, and cold-start stability.
