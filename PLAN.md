# Ziidi Trader Web PWA plan

## Goal

Create `~/stock-app-web` as a standalone, browser-only PWA for Ziidi Trader.
Use plain HTML, CSS and JavaScript, relative asset paths, and IndexedDB; do not
add a Python server or depend on a network connection for saved-data features.
Keep this repository independent from `~/stock-app`.

Do not copy personal data, screenshots, or reference files into this project.
Use original app icons and clearly labelled examples only.

## Implementation steps

1. **Project shell and PWA installability**
   - Add the plain static app shell, responsive soft light/dark styles, manifest,
     original local icons, and a root-scoped service worker using relative paths.
   - Cache the app shell and all required local assets; show **Ready offline**
     only after the required cache is installed successfully.
   - Check local navigation, install metadata, and failure messaging.

2. **Offline data foundation and typed entry**
   - Add a versioned IndexedDB schema and small repository helpers for prices,
     holdings, dividends, source/date provenance, and experiments.
   - Implement typed/pasted data entry with preview, validation, correction,
     and explicit save; retain conflicting observations rather than guessing.
   - Test normal, malformed, duplicate, and unavailable-IndexedDB cases.

3. **CSV and backup**
   - Add CSV preview/edit/confirm and save accepted rows through the same
     IndexedDB data layer.
   - Add validated export/import backup. Import must preview and confirm before
     merging; do not silently clear or replace existing records.
   - Test malformed files, empty files, and invalid or incompatible backups.

4. **Local screenshot OCR**
   - Integrate Tesseract.js and English language data as local assets only;
     no CDN or remote runtime fetch. Include required license notices.
   - Provide editable OCR results and require confirmation before saving.
   - Verify offline OCR after first-time assets are cached and handle missing
     image, unreadable image, and unavailable OCR assets without losing data.
   - Ask separately before installing packages or downloading/bundling OCR
     assets.

5. **Saved-data screens**
   - Implement prices/trends, portfolio and fee-aware scenarios, dividends,
     evidence/provenance and staleness/conflict states, plus Learn examples
     based on saved data.
   - Keep forecasts in a separate Experiment area and score only against later
     real observations. Label any illustrative sample data.
   - Test calculations, missing/stale/conflicting data, and offline operation.

6. **Optional online additions**
   - Add online price/dividend/news retrieval only where source terms permit.
     Record source and checked date, report failures, and preserve manual entry
     as the fallback. Online failure must not block saved-data features.
   - Keep this step after offline workflows are complete.

7. **Final verification and repository**
   - Verify responsive operation for a small Android screen and low-memory
     device, full offline reload, cache/readiness failures, backup round-trip,
     and all feature-specific failure cases.
   - Run available tests and browser checks without adding tools unless needed
     and approved.
   - Initialize and commit changes in this directory's own Git repository;
     do not alter or commit the separate `~/stock-app` repository.

## Working rules

- Implement one step at a time; update this plan after each completed step.
- Wait for approval of this plan before implementing.
- Ask before installing dependencies or removing files.
- Never invent financial data; show source, date, and missing/old/conflicting
  status explicitly.

## Status

- Step 1 complete: added the responsive static shell, relative-path manifest,
  original SVG plus generated 192px/512px PNG icons, local service-worker shell
  cache, install prompt, theme/text controls, and an offline-readiness status
  confirmed by the worker's exact cache-version check.
- Step 2 complete: added a versioned IndexedDB schema for observations,
  holdings, dividends, quotes, rules, and experiments; typed price review/edit/
  confirm flow; duplicate and conflict handling; local source/date provenance;
  and offline saved-price/holding views. Parser, validation, failure-path,
  service-worker, and syntax tests pass (9 tests).
- Step 3 complete: added local CSV parsing with delimiter detection and column
  mapping, editable row review, failed-file reporting, and confirmed import
  through the shared observation store. Added JSON backup export and strict
  preview/merge import; existing holdings are skipped rather than overwritten.
  CSV, malformed-input, provenance, service-worker, and syntax tests pass
  (11 tests).
- Step 4 implementation complete: bundled Tesseract.js 7.0.0, core 6.1.2,
  and English data 1.0.0 with local licenses; all 32 MB of runtime assets are
  precached. OCR accepts a local image, enforces file/pixel limits, releases
  the worker, and requires editing/review before records are saved. Asset
  integrity, local-path, cache, parser, and syntax tests pass. A browser binary
  is unavailable here, so actual recognition and a real offline reload remain
  unverified.
- Step 5 complete: added saved-price trends, staleness/conflict handling,
  fee-aware portfolio scenarios and goal-price inputs, dividends/yield on
  saved cost, trade calculator with fee-inclusive limits, sourced quote
  evidence, unverified editable rules, an evidence-based weekend report,
  data-backed Learn cards, and separate experiments scored only against later
  saved prices. Backup now includes each of these record stores. Analysis,
  invalid-input, provenance, asset, cache, and syntax tests pass (19 tests).
- Step 6 implementation complete: added a button-only AFX Kwayisi price fetch
  using the previously recorded robots/terms audit, persistent 60-second
  cooldown, page-date/fallback-date labeling, preview and manual confirmation.
  No alternate source is queried or restrictions bypassed; failures keep typed,
  CSV, and OCR entry available. News and online dividend sources remain
  disabled because no terms-approved source is available. The project suite
  now passes 24 tests.
- Step 7 verification complete: `node --test` passes all 24 tests; authored and
  bundled JavaScript syntax checks pass; local OCR API, PNG/WASM/gzip assets,
  relative manifest, and static HTTP delivery were checked. No browser binary
  is available, so real install, IndexedDB CRUD, OCR recognition, offline reload,
  and browser CORS behavior remain unverified. This project is staged for its
  initial commit in its independent Git repository.
