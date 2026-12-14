# Native Engines & Platform Adapters (`proapp`, rev `b17cc7e` + M0/M1)

All native capabilities sit behind typed adapters in `src/native/adapters/` and generation-fenced engines in `src/engines/`:

| Engine / Adapter | Implementation Status | Platform Notes |
|---|---|---|
| **Secure Storage** (`secureStorage.ts`, `secureStorage.adapter.ts/.web.ts`) | **Implemented** | `react-native-keychain` (Keystore/Keychain) on native; in-memory `Map` only on web |
| **Session** (`session.service.ts`) | **Implemented & M0-Aligned** | Single-flight `refreshPromise` & `restorePromise`, `sessionGeneration` fencing, logout tombstone, `/api/Auth/*` integration |
| **Biometrics & App Lock** (`appLock.service.ts`, `biometric.adapter.ts/.web.ts`) | **Implemented (Native)** | `BiometricPrompt` / `LocalAuthentication`; web adapter fails closed; physical biometric hardware verification **BLOCKED** |
| **Audio & Haptics** (`feedback.service.ts`, `audio.adapter.ts`, `haptic.adapter.ts`) | **Implemented (Native)** | Android `SoundPool`/`Vibrator`, iOS `AVAudioPlayer`/`UIImpactFeedbackGenerator`; physical verification **BLOCKED** |
| **Voice** (`voice.service.ts`, `voice.adapter.ts/.web.ts`) | **Implemented (Native)** | Android `MediaRecorder`/`MediaPlayer`, iOS `AVAudioRecorder`/`AVAudioPlayer`; web adapter fails closed; live hardware check **BLOCKED** |
| **Attachments** (`attachment.service.ts`, `attachment.adapter.ts`) | **Implemented (Native)** | MIME/extension/magic-byte validation, private cache; multipart upload pending live backend |
| **Offline SQLite & Sync** (`offline.service.ts`, `sync.service.ts`, `offlineDb.adapter.ts`) | **Implemented (Native)** | Schema v5 (`is_legacy`), org/account-scoped recovery; backend outbox replay pending |
| **Notifications & Realtime** (`notification.service.ts`, `realtime.service.ts`) | **Implemented Shell / Pending Backend** | Safe deep-link parser & `RouteGuard`; live push/SignalR provider pending |
