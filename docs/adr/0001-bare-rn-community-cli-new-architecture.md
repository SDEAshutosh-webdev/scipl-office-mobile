# ADR 0001: Selection of Bare React Native Community CLI & New Architecture

## Status
Accepted

## Context
The SCIPL Office mobile application is an enterprise executive and field operations application for Android and iOS requiring direct access to native device hardware (biometrics, secure keystore/keychain, audio focus, low-latency haptics, background network listeners).
The prompt mandates:
- Bare React Native Community CLI.
- React Native New Architecture (Fabric view renderer and TurboModules).
- Hermes JS engine.
- Strict prohibition of Expo, Expo Router, TanStack Router, and WebView-based application screens.

## Decision
We adopted bare React Native `0.78.0` with React `19.0.0` configured with:
- `newArchEnabled=true` and `hermesEnabled=true` in `android/gradle.properties`.
- iOS `Podfile` configured with `:fabric_enabled => true` and modern TurboModule headers in `AppDelegate.mm`.
- Metro Bundler with path aliasing (`@/*` -> `src/*`).

## Consequences
- **Positive**: Native hardware execution without runtime abstractions, reduced memory footprint, 60/120fps fluid UI animations, zero dependency on third-party cloud build services (Expo EAS).
- **Positive**: Complete compatibility with native sound playback, biometrics, and filesystem operations.
- **Trade-off**: Requires maintaining native Android (`android/`) and iOS (`ios/`) build configurations explicitly.
