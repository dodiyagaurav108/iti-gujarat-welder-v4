# Built-In Local Question Bank Directory

This directory holds the **built-in offline question bank** and **original figures** bundled directly into the application so students never need to import files manually.

## Directory Structure

- `manifest.json` — Question bank version and metadata. Bump `"version"` whenever you add or update bundled files so existing installs auto-sync on next launch.
- `tt.json` — Structured Trade Theory (`TT`) questions.
- `es.json` — Structured Employability Skills (`ES`) questions.
- `wcs.json` — Structured Workshop Calculation & Science (`WCS`) questions (converted from `Welder_WCS_ED_2026.pdf`).
- `ed.json` — Structured Engineering Drawing (`ED`) questions (converted from `Welder_WCS_ED_2026.pdf`).
- `previousPapers.json` — Optional Previous Year Paper metadata entries.
- `figures.json` — Optional key-to-dataURL map of question/option figures.
- `figures/` — Drop original figure images (`.png`, `.jpg`, `.jpeg`, `.webp`, `.svg`) directly here. Vite bundles them automatically for 100% offline access.
- `sources/` — Optionally drop raw original source files directly here (`Welder_TT_2026_Blooket_Fixed.csv`, `Welder_ES_Blooket_2026.xlsx`, `Welder_TT_Figures.zip`, `Welder_WCS_ED_Figures.zip`, or structured `.json` files). They are bundled locally and automatically loaded into IndexedDB on first launch.

## Strict Preservation Policy

All original English text, Gujarati text, options, QIDs, answer keys, and figures are preserved verbatim without rewriting or auto-correcting. Missing Question placeholders are automatically excluded from examinations.
