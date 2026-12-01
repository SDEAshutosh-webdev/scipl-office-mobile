# V58 Import Manifest & Integrity Verification

- **Import Date:** 2026-12-01
- **Original Archive:** `docs/references/phase-06/v58/originals/SCIPL_Office_V58_PWA_Download (9).zip`
- **Archive Size:** `250,256` bytes
- **Archive SHA-256:** `88ada5a722014f90c491c481bdb5bc67718451228a589f8d2e0f132d385da1e3`
- **ZIP Integrity (`zipfile.ZipFile.testzip()`):** PASS (`7` entries, `0` corrupt, path-traversal guard verified)
- **Git Baseline Verified:** `main` at `ec6d500c0e5525036f8a1e94b9be85f42c2fa1bf` (`origin/main` matched)

## Extracted Files (`docs/references/phase-06/v58/extracted/`)

| File | Expected | Present | Size (bytes) | SHA-256 |
|---|---|---|---:|---|
| `index.html` | Yes | Yes | 1,018,333 | `1953282cd528bbbfc469e6e2fbdfd0469b4808bf6341897b19c98d950351ed42` |
| `manifest.webmanifest` | Yes | Yes | 654 | `d9977cbe389e06155e2f64746d212ee7e5eb010ca863f8f37808a25998866061` |
| `sw.js` | Yes | Yes | 894 | `0d0ee7afce388d0d5503e8b3f36bd19ed70f67623eb549aa0eb501792176eb0d` |
| `README.txt` | Yes | Yes | 275 | `72d6503dc7571b968a9b04e87d5deb21c874e80118f83fdf7b7622a824f48c0d` |
| `icon-192.png` | Yes | Yes | 2,420 | `6eebce2df098e370a80b01b1afa8c99b607777d72670becab92334efcfc913ec` |
| `icon-512.png` | Yes | Yes | 6,484 | `91d558e89588555571c90ce9b599f6f6ab9df2f0aeaa4c5de10028224f62b30b` |
| `icon-maskable.png` | Yes | Yes | 6,484 | `91d558e89588555571c90ce9b599f6f6ab9df2f0aeaa4c5de10028224f62b30b` |

## Captured Screenshots (`docs/references/phase-06/v58/screenshots/`)

- `v58-initial-402x874.png` (`24,405` bytes) — Mobile viewport (`402×874`) showing initial Login sheet (`SCIPL Office · One organisation · Offline demo`)
- `v58-desktop-1280x900.png` (`30,077` bytes) — Desktop viewport (`1280×900`)
- *Note:* Headless Edge captures the initial unauthenticated Login screen; interactive logged-in states (MD dashboard, task workflows, admin) were analysed directly from `index.html` JS/CSS source (`1,015,037` chars of JS).
