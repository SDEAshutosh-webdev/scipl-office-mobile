# Latest Design Team Reference Package (Active Phase 6 Source)

This directory contains the complete, verified design package supplied by the design team for SCIPL Office Phase 6.

## Directory Layout

- `originals/` — Unmodified original files as supplied (`Director Performance App-project.zip`, `Director Performance App (1).html`, `Director Performance App · design description.md`).
- `extracted/` — Safely extracted contents of `Director Performance App-project.zip` (4 interactive artboards: `Main.dc.html`, `Standard.dc.html`, `Compare.dc.html`, `Employee.dc.html`, plus `canvas.json`, `README.md`, and `_runtime/`).
- `screenshots/` — Rendered reference screenshots captured locally from the extracted artboards (where headless browser rendering is available).
- `DESIGN-REFERENCE-MANIFEST.md` — File inventory, SHA-256 checksums, ZIP integrity verification, and licensing/font notes.
- `DESIGN-TRACEABILITY.md` — Artboard-to-native-screen mapping across Phase 6 sprints.
- `DESIGN-BUSINESS-RULES.md` — Mandatory separation between visual layout inspiration and backend-authoritative / excluded business rules.

## Viewing Locally

To preview the interactive HTML artboards in a browser:

```bash
cd docs/references/phase-06/latest-design-team/extracted
python -m http.server 8080
```

Then open `http://localhost:8080/Main.dc.html`.

> **Important:** These files are design documentation only and MUST NOT be bundled into `src/`, `android/`, or `ios/` production builds.
