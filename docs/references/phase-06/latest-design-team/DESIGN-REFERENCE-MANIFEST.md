# Design Reference Manifest

**Package:** SCIPL Office — Phase 6 Latest Design Team Package
**Import Date:** 2026-12-01
**ZIP Integrity Check (`zipfile.ZipFile.testzip`):** PASS (9 entries, 0 corrupted entries, path-traversal guard verified)

## Originals (`docs/references/phase-06/latest-design-team/originals/`)

| Filename | Size (bytes) | SHA-256 | Role |
|---|---:|---|---|
| `Director Performance App-project.zip` | 717,227 | `6785e7222c76cc407d02d8e93197c0ad37974f1d64cead3d76af158169d2446a` | Complete 4-artboard project archive |
| `Director Performance App (1).html` | 630,082 | `0c845baf9fabdddd653d2be3c73e18eacebd645c424fd1e4d9397c78db95783c` | Standalone interactive single-file HTML export |
| `Director Performance App · design description.md` | 11,060 | `d7e263228ec846d4d3a116a0069f72e6dead51f36ccfd29e8c9329b1185ca035` | Design team architecture & parameter narrative |

## Extracted Artboards & Assets (`docs/references/phase-06/latest-design-team/extracted/`)

| File | Size (bytes) | Canvas Spec (`canvas.json`) | Purpose |
|---|---:|---|---|
| `Main.dc.html` | 472,902 | 402×874, radius 36, `launch.file` | Primary executive Home & full interactive prototype (`Plus Jakarta Sans` + `Playfair Display`) |
| `Standard.dc.html` | 23,510 | 390×844, radius 36 | Standard executive Home layout variant (`IBM Plex Sans` + `IBM Plex Mono`) |
| `Compare.dc.html` | 11,311 | 390×900, radius 36 | Division × parameter comparison matrix |
| `Employee.dc.html` | 8,801 | 390×844, radius 36 | Employee drill-down (earlier concept) |
| `canvas.json` | 1,173 | — | Artboard coordinates, titles, and launch focus |
| `README.md` | 815 | — | Design-tool export notes |
| `_runtime/react.js` | 10,751 | — | Prototype runtime (not for production app) |
| `_runtime/react-dom.js` | 131,835 | — | Prototype runtime (not for production app) |
| `_runtime/support.js` | 55,151 | — | Prototype runtime (not for production app) |

## Font & Asset Licensing Notes

- `Main.dc.html` references Google Fonts (`Plus Jakarta Sans`, `Playfair Display`) via `<link>` when viewed in a browser.
- `Standard.dc.html`, `Compare.dc.html`, and `Employee.dc.html` reference Google Fonts (`IBM Plex Sans`, `IBM Plex Mono`).
- Native React Native implementation uses system/bundled typography tokens with `Plus Jakarta Sans` (and `Playfair Display` for selected display titles) plus Marathi Devanagari fallback (`Noto Sans Devanagari` / platform Devanagari). No external CDN font requests are made at runtime in the mobile app.
- `_runtime/*` files are export runtime scripts belonging strictly to `docs/references/phase-06/latest-design-team/extracted/` and are excluded from Metro, Android, and iOS bundles.
