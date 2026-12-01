# Permanent Design Freeze & Change-Management Process

To prevent future design updates from triggering architectural rewrites or silent scope drift:

1. **Mandatory Design Release Package Record:** Every new design release imported into `docs/references/phase-06/` MUST include:
   - Version identifier and unmodified source files in `originals/`
   - SHA-256 checksums and safe extraction into `extracted/`
   - Screen and interaction inventory + diffs from the previous active reference
   - Architecture impact assessment (confirming Bare RN CLI, TypeScript strict, feature-first, TanStack Query, Zustand, and native engines remain intact)
   - Backend contract impact (`docs/backend-handover/`)
   - Security and data-ownership impact
   - Implementation status (`KEEP` / `RESTYLE` / `EXTEND` / `NEW` / `CONFLICT` / `DEFERRED`)
   - Explicit Product-Owner decisions (`PRODUCT-DECISIONS-REQUIRED.md`)
2. **Design Freeze Rule:** Active implementation sprints build ONLY against the Technical Lead-approved reference version. Candidate references (such as `v58/`) are staged for impact assessment first and do NOT authorise immediate `src/` edits.
3. **No Architectural Rewrite Rule:** Visual or workflow changes must extend existing repositories, hooks, contracts, and `src/design-system/` primitives rather than introducing WebView, Expo, or parallel screens.
