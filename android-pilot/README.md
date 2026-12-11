# Sahmino Android pilot wrapper — install test only

This module creates a **debug APK** containing a minimal Android WebView shell
for the existing public GitHub Pages PWA:
https://raminhashemi1.github.io/sahamban/

## Strict scope

- This is **not** a signed production release for Myket, Cafe Bazaar, or Google Play.
  The owner-approved permanent Android package ID is `ir.sahmino.app`; the debug pilot uses the separate ID `ir.sahmino.app.pilot` so it installs alongside prior builds without replacing their data;
  the build-generated debug certificate is temporary and must **not** become
  the production signing key.
- No checkout, Pro subscription, account registration or payments are added.
- This shell does **not** migrate browser Chrome/PWA localStorage or portfolio
  to WebView. Existing users MUST export their backup in the original PWA first,
  and carefully test an import with synthetic data. Do not uninstall the old
  PWA or wipe its data.
- WebView file imports use Android's system file picker. Local backup export
  uses AndroidX `WebMessageListener`, restricted to the exact HTTPS GitHub Pages
  origin and main frame, then Android's `ACTION_CREATE_DOCUMENT` picker. The
  native handler accepts only the timestamped backup filename/schema, allowlisted
  local-storage keys and a 256 KiB maximum; it exposes no general-purpose
  JavaScript interface and requests no broad storage permission. Browser Blob
  download remains the fallback outside the Android wrapper. CI validates the
  bridge, but physical-device export, save, cancellation and re-import are still
  required before real portfolios should rely on it.
- It relies on HTTPS to load the current public web app, not an embedded offline
  bundle. Service-worker/offline handling and slow networks require physical
  device validation. No `addJavascriptInterface` or unrestricted JavaScript bridge is used.
- Only HTTPS `raminhashemi1.github.io/sahamban/` navigation remains inside
  the app. Other HTTPS links go to an external browser; non-HTTPS and
  special-scheme navigation is blocked.
- Internet is the only declared Android permission; WebView file/content
  access and cleartext HTTP are explicitly disabled; automatic Android backup
  of app data is disabled.
- A user-approved package ID, actual release signing key handled only in a
  secure owner-controlled build environment, genuine asset/icon and screenshots,
  store policy compliance, private data handling, and physical Android
  acceptance are still prerequisites for release.

## How to build a test APK

GitHub Actions workflow `Sahmino Android pilot debug APK` uses Java 17,
Android SDK 35, Gradle 8.11.1 and Android Gradle Plugin 8.9.2 to build
`app-debug.apk` in CI. It uploads a **debug artifact**, not a marketplace
release. No key files or signing passwords are stored in the repository.

For local development with an installed Android SDK:

```sh
gradle -p android-pilot :app:assembleDebug
```

Run pure Java navigation checks:

```sh
mkdir -p /tmp/sahamban-java-tests
javac -d /tmp/sahamban-java-tests   android-pilot/app/src/main/java/ir/sahamban/pilot/TrustedNavigation.java   android-pilot/tests/TrustedNavigationTest.java
java -cp /tmp/sahamban-java-tests ir.sahamban.pilot.TrustedNavigationTest
```

## Acceptance still required

Physical Android device: PWA loading, RTL, basic navigation, browser
handoff, permissions, synthetic 20/100-holding portfolio import and export,
offline/slow network, cold/warm start, font scaling, TalkBack, and secure
update behavior. Record device/Android/WebView versions and actual results.
Only afterwards choose a market-specific release wrapper/signing approach.
Trusted Web Activity (TWA) additionally requires domain-root
`/.well-known/assetlinks.json` associated with the final **real** APK
signing certificate; a Project Pages path alone cannot satisfy it.


## Product brand
The current product name shown to users is **سهمینو (Sahmino)**. Historical repository slug, source identifiers, storage keys and URL paths containing `sahamban` are compatibility identifiers and are intentionally retained unless a separate migration is designed and tested.


## Local backup export implementation — v150

The wrapper registers `sahambanNativeBackup` only when WebView supports `WEB_MESSAGE_LISTENER`. Native code independently validates the exact `https://raminhashemi1.github.io` origin, main-frame status and `/sahamban/` path. The request is limited to the fixed JSON filename, schema version 1, five approved storage keys and 256 KiB. The user chooses the destination through Android's Storage Access Framework. After writing, the native wrapper reopens the selected document and requires an exact byte-for-byte readback (bounded to 256 KiB) before reporting success. No backup bytes are uploaded to a server. The browser's Blob fallback remains available when the native listener is unavailable.

A successful CI build and synthetic bridge tests do not prove physical-device operation. Before release, test export, picker cancellation, saved-file presence, app restart, import and exact synthetic-data restoration on a real Android device.

## Acceptance matrix — run only on a physical Android device

Record the device model, Android version, Android System WebView/Chrome version, app version, date, and result for each row. Do not use the 19 real holdings for destructive import/restore tests; use a synthetic backup with a distinct marker and verify the original PWA remains installed and untouched.

| Area | Safe acceptance procedure | Pass evidence |
|---|---|---|
| Install / identity | Install the debug APK alongside the existing Chrome PWA; confirm the launcher label and package `ir.sahmino.app`. | App launches; existing PWA and its data remain present. |
| Trusted navigation | Open the app; follow one same-origin Sahmino link and one external HTTPS link. | Same-origin stays in WebView; external HTTPS opens browser; no unsafe scheme is executed. |
| RTL / scaling / accessibility | Inspect Persian layout, increase Android display/font size, enable TalkBack and navigate controls. | No clipped critical controls; labels and focus order are usable. |
| Cold / warm start | Launch, background/resume, force-stop and relaunch. | App returns to the expected page without data loss or crash. |
| Import (synthetic only) | Use Android file picker to select a small synthetic CSV/JSON accepted by the PWA. | Picker returns the selected file and preview is correct; do not confirm any real portfolio replacement. |
| Export bridge | Export a synthetic local backup; save it, cancel a second picker request, then inspect the saved file. | Saved JSON exists, parses, uses the fixed filename/schema, and contains only synthetic data; cancellation does not report success. |
| Re-import (synthetic only) | In a disposable test state, import the saved synthetic JSON and verify exact values. | Exact synthetic values return; no real portfolio is used or replaced. |
| Offline / weak network | With only synthetic data loaded, open once online, enable airplane mode, cold-start and navigate cached views; restore network. | Cached shell and local synthetic data remain usable; network-dependent data is clearly unavailable rather than shown as fresh. |
| Update | Install a newer debug build over the pilot without clearing app data. | App updates in place and synthetic local state remains intact. |

Never clear WebView storage, uninstall the existing PWA, or run restore against a real portfolio during acceptance. A debug APK is for testing only and must not be distributed as a store release.


## Owner-signed production release workflow

The separate manual workflow `.github/workflows/android-release.yml` is the only
path that creates a production-signed package. It does not run on pushes or pull
requests and does not submit anything to a store.

Before dispatching it, the owner must configure the following Actions secrets
in the `production-release` environment. Configure required reviewers / deployment protection for this environment in GitHub Settings if a human approval gate is desired. The workflow itself:

- `SAHMINO_RELEASE_KEYSTORE_BASE64`: base64 encoding of the owner's production
  JKS/keystore file (encode locally; never commit the file).
- `SAHMINO_RELEASE_STORE_PASSWORD`
- `SAHMINO_RELEASE_KEY_ALIAS`
- `SAHMINO_RELEASE_KEY_PASSWORD`

The owner must also choose the store-approved `versionCode` and `versionName`
and select APK, AAB, or both only after checking the current requirements in
each store's publisher panel. The workflow validates inputs, decodes the key
only into the ephemeral runner's temporary directory, builds with Java 17 /
Gradle 8.11.1 / Android SDK 35, verifies package signatures, prints only public
certificate information and SHA-256 digests, uploads the signed build artifacts,
and removes the temporary keystore. It does **not** create a GitHub Release or
submit to Myket/Cafe Bazaar.

Never paste the keystore or any signing password into chat, issues, pull
requests, repository files, or workflow logs. Keep an encrypted offline backup
of the keystore and independently verify that it can be restored before
relying on it for updates.


## Isolated synthetic SAF acceptance pilot

The debug workflow can build a side-by-side pilot that opens `/sahamban/saf-acceptance-test.html` instead of the production PWA. That page constructs one fixed synthetic snapshot in memory and sends it through the same origin-scoped Android SAF bridge; it does not read or write localStorage and does not access the user's portfolio. Install only the debug `.pilot` package alongside the production app. Use it to save the JSON in Downloads, inspect the marker `SAHMINO-SAF-TEST-20261202-ONLY-SYNTHETIC`, then open the picker a second time and cancel. Do not import/restore the test file into the production app. This test APK is temporary, debug-signed, and not for store distribution.


Build note (2026-12-02): the isolated synthetic SAF debug pilot build completed successfully in GitHub Actions run 46939670476 and published artifact `sahmino-android-pilot-debug-UNSIGNED-FOR-STORE` (SHA-256 `049aea80c601656e8cb1c4f2d4d88c163d3887e7562b71a344f34977c9640179`). This confirms CI build only. The APK remains test-only, debug-signed, package `ir.sahmino.app.pilot`, expires from artifact storage on 2026-12-09, and is not distributable to stores. Physical SAF picker/save/cancel/file-inspection acceptance on the owner's device is still required.


Physical device acceptance update (2026-12-03): The owner completed the isolated synthetic SAF flow on a Samsung Galaxy S23 FE. The Android picker opened, a JSON file matching `sahamban-local-backup-v1-<timestamp>.json` was found and read with the expected synthetic marker and single TEST-ONLY record, and a second picker request was cancelled with the explicit result that no file was saved. This is PASS for the isolated synthetic SAF save/find/read/cancel path only. It does not validate production portfolio export, import/restore, or the signed store Release Candidate. Do not restore the synthetic file into the production app.


## ثبت تصاویر واقعی بسته امضاشده 1.0.4

برای تولید سه تصویر از همان APK امضاشده Release، در حال حاضر workflow خودکار capture فعال نیست. تلاش قبلی در ۴ دسامبر بدون job/تصویر معتبر خاتمه یافت و تغییر آزمایشی آن revert شد. تا زمان افزودن و تأیید یک مسیر خودکار معتبر، سه تصویر باید از اجرای واقعی همان APK تهیه و از نظر نسخه، محتوای نمایشی، ابعاد و نبود اطلاعات خصوصی بازبینی شوند. تصویر مرورگر/PWA یا emulator بدون اتصال اثباتی به APK جایگزین این مدرک نیست. capture به‌تنهایی پذیرش فیزیکی روی گوشی مالک را جایگزین نمی‌کند.


## CODAL connection test on a physical Android phone

The Android debug workflow also builds a separate CODAL-only connection test APK (artifact: sahmino-codal-connection-debug-TEST-ONLY). It uses the isolated package ID ir.sahmino.app.codaltest, opens the public market-connectivity-test.html#codal-diagnostic page at launch, and can be installed alongside the Sahmino pilot and Chrome PWA. It performs only a read-only GET for the public issuer symbol shown on the page (default: ونوین); it does not read holdings, broker files, local backups, credentials, or personal data.

This APK is debug-signed for device testing only, not a store release. The page currently calls the already-deployed Worker. A successful phone test must show validated filing metadata; UPSTREAM_NETWORK_ERROR / HTTP 502 means the Worker could not reach its upstream source and is not evidence that the issuer has no disclosures. The APK opens the published GitHub Pages diagnostic page, so it tests the currently published page and Worker, not unmerged branch-only PDF/attachment UI changes.

Physical acceptance: install the .codaltest APK, open it, tap آزمون اتصال کدال, and record the full status text plus phone model, Android version, and Android System WebView/Chrome version. Do not include screenshots or exports containing portfolio data. When the Worker connection is fixed and metadata is returned, repeat the test and confirm the exact symbol, publication date, tracing number, and displayed source label.


Build and mobile diagnostic evidence (2026-12-11): CODAL-only debug APK built successfully in GitHub Actions run 48846306077, artifact sahmino-codal-connection-debug-TEST-ONLY (artifact ID 16556606006), package ir.sahmino.app.codaltest, SHA-256 847bf0454a35a564951490f0434ffecbd7af1e4d66a343d8147a9d6dfb35efb7. APK signature verification passed using APK Signature Scheme v2 with one signer. The 390x844 mobile-browser live test reached the Worker with the exact allowed GitHub Pages CORS origin and a read-only GET, but received HTTP 502 UPSTREAM_NETWORK_ERROR; no filing metadata was established. Synthetic local PDF preview/no-upload checks passed in Chromium and WebKit. Physical-device installation and the same one-button CODAL check are still pending.
