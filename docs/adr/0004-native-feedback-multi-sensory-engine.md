# ADR 0004: Multi-Sensory Native Feedback & Sathi Mascot Engine

## Status
Accepted

## Context
SCIPL Office incorporates an executive mascot ("Sathi") providing immediate feedback on task assignments, review approvals, QA completions, and validation errors. In bare React Native, browser audio APIs (`window.Audio`, `AudioContext`) are unavailable and cause fatal runtime crashes.

## Decision
We engineered a centralized **Multi-Sensory Native Feedback Engine** (`src/engines/feedback/`):
1. **Event Mapper**: Maps semantic application events (`task.assigned`, `task.closed`, `review.approved`, `validation.error`) to coordinated sensory outputs:
   - Audible bundled audio asset (AAC files).
   - Native haptic feedback pattern (Success, Warning, Error, Impact).
   - Visual floating Sathi toast notification with action button.
2. **Hardware Adapters**: All audio, haptic, and biometric hardware calls are routed through isolated adapters (`NativeAudioAdapter`, `NativeHapticAdapter`, `NativeBiometricAdapter`) in `src/native/adapters/`. Screens never directly call hardware libraries.
3. **Granular Preferences**: Independent toggles for sound effects, interaction clicks, and haptic feedback configured via `ProfileSettingsScreen`.

## Consequences
- **Positive**: Rich, executive-grade multi-sensory feedback with zero risk of browser API crashes.
- **Positive**: User preference compliance (respects device silent mode and accessibility settings).
- **Trade-off**: Requires maintaining native audio asset bundles across Android and iOS projects.
