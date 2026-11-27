# Security, deployment and operational readiness

## Threat model and controls
| Threat | Required control |
|---|---|
| OTP brute force, enumeration, replay | Server CSPRNG, keyed hash with secret, expiration, one-use, attempt/rate limits per identity/device/IP, generic response, audit; dev-only fake provider gated by environment |
| Token theft/replay | TLS, short-lived access, rotating refresh token hashes, replay family revocation, secure native Keychain/Keystore, no token in AsyncStorage/logs |
| IDOR and privilege leakage | Verified active workspace, scoped SQL and resource policy at every endpoint, negative tests including files, notification and SignalR |
| Privilege escalation | Delegation envelope, review, policy version, last-admin protection, audit |
| Duplicate/task race | Idempotency request hash, unique keys, rowversion + transaction; return 409/412 and reload |
| Malicious files | Private quarantine, MIME/signature/size checks, malware scan, short-lived authorized URL, no executable inline rendering, deny path traversal |
| Offline leakage | Scoped storage, TTL, encryption decision, purge on logout/revocation, don't cache secrets or unrestricted directory |
| Notification leak | Generic lock-screen preview, minimal payload ID, auth on deep link, no sensitive content in metrics/logs |
| Device loss | Session revoke, app-lock on background/timeout; biometrics only unlock valid existing session; PIN fallback with throttling; no bypass authentication |
| Worker duplicate/loss | Atomic outbox, lease expiry, idempotent processing, dead-letter and safe replay, audit |

## Environments
Dev uses isolated synthetic data and development-only OTP adapter; QA/staging uses test provider credentials and real release builds; production secrets from approved vault, managed credentials, least privilege. HTTPS everywhere. API and worker identities separate where possible. DB backup with encryption, point-in-time recovery per approved policy; verify restores regularly. Object storage private and retention/deletion policy. Migration runner once per release, backwards-compatible expand/contract migrations; no automatic destructive DB changes at startup. Deploy server additive API first, then native client. Rollback API/worker to previous compatible image; roll forward DB if irreversible; document repair scripts. No mobile auto-update mechanism without approved signing/distribution.

## Observability
Structured JSON logs with correlation ID, actor/organisation IDs where allowed, operation/outcome/latency, no raw payload secrets. OpenTelemetry traces across API, SQL and worker. Metrics: API p95/p99 and errors, auth throttles, DB deadlocks, outbox oldest age/lag, retry/dead-letter counts, recurrence delay, delivery failure/invalid tokens, client crash rate, startup time, memory, slow renders. Health liveness and readiness (DB connectivity, dependency status) separated. Define thresholds in staging with actual traffic. Runbook: identify correlation/event/job ID, inspect state, retry only after fix; never edit status history manually without approved remediation.

## Mobile release
iOS requires macOS/Xcode, signing and actual device testing; select internal distribution (managed/custom apps/TestFlight as appropriate, confirm eligibility). Android Gradle signed release and approved internal distribution. Use secure CI certificate storage. No hardcoded endpoints/secrets; flavor/scheme config; version/build numbers. Test cold launch, background/resume, audio focus, silent settings, notification permissions, app lock, offline reconnect, large text, accessibility. Native libraries pinned after real compatibility verification. PWA sound failures are not evidence of native sound behavior. Device-level settings/hardware can still suppress native audio/haptics.
