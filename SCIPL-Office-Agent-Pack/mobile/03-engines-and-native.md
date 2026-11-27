# Native engines, adapters and shared services

Engine is a responsibility with a typed interface; not a separate process or giant class. App bootstrap wires adapters to the engine; feature hooks call public services. No library-specific types leak into domain/UI. Prefer simple functions over generic framework building.

| Engine | Interface / events | Failure handling |
|---|---|---|
| Session | requestOtp, verify, refresh, signOut, selectWorkspace, onSessionChanged | Single refresh flight, revoke/purge, dev OTP strictly nonprod |
| Permissions | getCapabilities, can(capability), requireResource (server call), onPolicyChanged | UI hints only, reload after 403, default deny |
| Feedback | emit(event), configure(prefs), stop(), testSound | Rate limits, priority, no overlapping cues, visual fallback |
| Notification | registerDevice, unregister, handlePush, openById | Native permission prompt, token rotation, authenticated deep link |
| Realtime | connect(scope), disconnect, onInvalidation, recover | Backoff+jitter, resubscribe authorized scope; refetch after reconnect |
| Sync | saveDraft, enqueue, drain, discard, listConflicts | Scope-bound queue, idempotency, auth recheck, backoff, user conflict resolution |
| Attachments | pick, upload, cancel, preview, download, retry | Quarantine status, limits, private URLs, retry upload sessions |
| Voice | startRecord, stopRecord, cancel, play, transcribeOptional | Mic permissions, visible recording, release resources, typed fallback |
| AppLock | enable, lock, unlock, evaluateTimeout | Platform biometrics with secure fallback; never bypass revoked session |
| Theme/motion | getTheme, setTheme, reducedMotion, animationPreset | Semantic tokens, accessibility override |
| Time | periodBounds, format, toUtc, recurrencePreview | Clock injection, timezone explicit; server authoritative |
| Error/telemetry | normalize, report, withCorrelation | No secret logging, inline error + deduped feedback |

## Feedback engine details
`engines/feedback/{feedback.service.ts,feedback.registry.ts,feedback.types.ts,feedback.preferences.ts}`, `native/adapters/{audio,haptic,biometric,voice,camera,storage,notification}.adapter.ts`, `design-system/feedback/{ToastHost,SathiMascot,FeedbackProvider}.tsx`. A successful mutation emits typed event only after durable API response. Toast includes clear concise title and optional View action to authorized task. For offline queued state use distinct pending event. One toast host, dedup by operation/event ID, bounded queue (errors outrank success), duration ~3s, optional action ~6s, dismissible; accessibility announcement and reduced-motion static mascot. Sound/haptic only if user and OS allow. Bundled short original sounds (not generated per tap); preload common assets, release on teardown, respect audio focus/AVAudioSession, don't play while recording or in background, volume controlled by OS, no silent-mode override without approved policy. Recover native engine on app foreground; distinguish engine initiation from audible output. Android vibration/Android haptics and iOS impact/notification feedback via adapters. Feature must not call native APIs directly.

Registry: task.assigned -> assigned chime/Success/celebrate; task.closed -> complete/Success; task.reviewed and QA pass -> review/Success; task.reopened/blocker -> warning/Warning; validation.failed -> error/Error; comment.posted -> comment/Light; attachment.added -> file/Light; session.signedIn -> login/Success; config.saved -> success/Success; navigation.select -> optional tap/selection/no mascot. Scrolling silent. Other task/admin actions mapped consistently. Sound feedback and interaction sounds separate toggles; haptics and motion separate; test sound/haptic button with actual platform capability display; honor silent mode and accessibility. Device release builds mandatory, test iOS background/resume and Android focus.

## Worker vs mobile responsibility
Native app does not schedule business recurring tasks or guarantee push delivery when killed. Backend .NET Worker generates occurrences, sends reminders and notification deliveries, and reconciles imports. Mobile handles local draft, native permissions, device token, inbox and deep link. Never show recurrence created twice due to reconnect or duplicate event.

## Offline and attachment lifecycle
Picker copies files into app-owned temp storage with generated names; validate size/type locally for UX, server scans authoritatively. Voice note is attachment with MIME, duration; optional transcription requires consent and chosen provider, do not assume offline support. Upload session returns signed PUT and expiry or API stream; finalize idempotently; state PendingScan/Ready/Rejected. Only Ready attachments link/download; draft can retain upload tokens temporarily with TTL. Cleanup abandoned temp files and orphan uploads. No public URL or raw blob in task JSON.
