# Ziidi Trader Web PWA

Browser-only NSE Kenya tracker. The app has no Python server, build step,
runtime CDN, or remote OCR dependency. Prices, holdings, dividends, quote
evidence, rules, and experiments are stored in the browser's IndexedDB.

## Run

Serve this directory as a static site from `localhost` or HTTPS, then open it in
a modern browser. Service workers do not work from `file://`; use an existing
static web server or static host. No application server is required.

The first online visit caches the complete app shell and OCR runtime, including
the English data file (about 32 MB). The header says **Ready offline** only
after the active worker confirms every required asset is cached. If caching
fails, the app says so rather than claiming offline readiness. Use the browser
menu to install it on Android.

## Data and privacy

- Typed/pasted prices, CSV, manual holdings, dividends, quote evidence, rules,
  and experiments all use the same local IndexedDB database.
- Review entries before saving. Source and date are retained; missing, old, and
  conflicting prices are shown instead of guessed.
- Screenshot OCR runs locally. The selected image is not saved by the app;
  OCR text and parsed rows remain editable until explicitly confirmed.
- Export backups regularly. Import previews and merges; existing holdings and
  rules are not silently replaced.
- The optional online button makes one user-initiated request to AFX Kwayisi.
  It respects a 60-second cooldown based on the source's robots.txt. Other
  candidate sites are disabled because their access rules did not permit
  automated fetching. Browser CORS or network failures use manual entry; no
  proxy or restriction bypass is attempted. Online news and dividend sources
  are not enabled.

## Tests

Run `node --test` from this directory. The tests use Node's built-in test runner
and do not install dependencies. They cover parsing, invalid inputs, offline
cache contents, OCR asset integrity, fee calculations, conflicts, and backup
validation.

Tesseract.js and language-data license notices are in `vendor/ocr/`.
