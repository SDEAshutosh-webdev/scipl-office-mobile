# UX reference and source limitations

The original V51 HTML/PWA was located in the conversation Library under `Ash/md-dashboard-v51.html` and `Ash/md-office-v51-pwa.zip`. Original file byte access was denied in this session; neither artifact is included. Download those exact files from the conversation/Library and add them here if the coding agent needs visual parity. Do not substitute an earlier version silently. This package includes the historical screenshots supplied in this conversation; they show iterations and proposed changes, not guaranteed final V51 rendering. Use `docs/01-product-and-ux.md` as the latest requirements and `mobile/02-design-system.md` for reusable component rules. Base palette confirmed by inspecting the first lines of the exact V51 source. Do not port demo behavior or browser code into production. Screenshots are illustrative, not live corporate data.

## Screenshot guide
- `01-home-command-and-kpis.png`: Home layout and compact KPI/daily summary/attendance; latest requirements supersede earlier button placement.
- `02-division-leadership.png`: compact task rows, horizontal leadership/person cards; latest order puts attendance after leadership.
- `03-task-detail.png`: compact task summary, tabs, assignment metadata.
- `04-task-summary.png`: assignment metadata and deadline; merge Team/Assigned date into this card.
- `05-division-catalogue.png`: division cards and native-style tabs; later two-row arrangement and adaptive size required.
- `06-task-previous-layout.png`: earlier detailed task flow; retain functionality but avoid duplicated metadata.
- `07-profile-settings.png`: settings issues to fix with shared native settings rows.
- `08-division-attendance-request.png`: screenshot annotation showing request to embed attendance; latest order governs.
- `09-period-filter.png`: compact date control, fix sizing/alignment.
- `10-teams-previous-large-cards.png`: historical oversized team tiles; use compact teams/projects instead.
- `11-manager-tabs.png`, `12-manager-tabs-alternative.png`: manager tabs; add consistent icons and accessible interactions.
- `13-home-summary.png`, `14-home-command-previous.png`, `15-attendance-link-previous.png`, `16-team-assignment-meta.png`: additional historical details, not target layout.
