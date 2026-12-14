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


## Official CODAL native Android search bridge — v163

The Android wrapper exposes a separate sahambanNativeCodal WebMessageListener only when the installed WebView supports the feature. It is restricted to the exact GitHub Pages origin, the trusted /sahamban/ main frame, and a single codal-search message schema. Native code issues a fixed, read-only HTTPS GET to search.codal.ir; the page cannot choose a URL, headers, cookies, redirect, or request body. Redirects are disabled, TLS verification is never bypassed, connect/read timeouts are bounded, and responses are capped at 2 MiB. JSON/XML content type and expected CODAL schema are checked before the raw metadata is returned to the existing JavaScript parser/reviewer.

The PWA prefers this native transport inside the Android wrapper. If the native request has a transient DNS/TLS/timeout/5xx failure, the existing Worker policy may be attempted; HTTP 401/403/429 and unverified/malformed responses are not bypassed. A successful native response is labelled CODAL_DIRECT / ANDROID_NATIVE; the existing reviewer still requires exact symbol, non-empty title, positive tracing number, valid Jalali date and unique tracing number. Financial evidence remains INSUFFICIENT_EVIDENCE until the original report and attachments are independently inspected. No trading signal is enabled by metadata search alone.

The revised debug APK is built with application ID suffix .codal2 so it installs side-by-side with both the earlier .pilot and .codal test builds rather than requiring their removal. It remains a debug-only test artifact, not a store release. Physical-device tests are still required for PWA-to-native message delivery and end-to-end search after this bridge is built.


## Deployment prerequisite for native CODAL bridge testing

The APK loads the hosted PWA from the fixed Sahmino GitHub Pages URL; it does not bundle the PR branch's HTML/JavaScript. Therefore the native WebMessageListener can only be exercised by the main CODAL module after the matching PWA JavaScript update is deployed to that URL. The standalone Android toolbar probe is a separate native HTTP test and does not prove that the hosted PWA is invoking the bridge. Install the new .codal2 APK once. After the PWA changes are merged and GitHub Pages serves the cache-busted module, that installed APK can exercise the bridge without another reinstall. The bridge's request now uses the same minimal Symbol + PageNumber=1 query as the known-good direct probe, and validates the Letters collection without requiring a nonessential Total field.

The revised bridge APK uses the distinct application ID suffix `.codal2`, so it can be installed alongside the earlier `.codal` diagnostic APK even if their debug signing keys differ. No existing app needs to be removed.

## Isolated education branch acceptance APK (TEST-ONLY)

The `Sahmino Android pilot debug APK` workflow also builds a side-by-side education-only APK for PR-based physical-device review. It uses package ID `ir.sahmino.app.learning` and opens directly at `#educationSectionV128`. It is debug-signed, is not a store release, and must not replace or be used to update the production app.

For this build only, Gradle packages the exact checked-out branch versions of `index.html`, `learning-v128.js`, and `app.js` into the APK. The WebView substitutes those three files only for the exact existing trusted GitHub Pages origin and paths. The packaged `app.js` has its single Service Worker registration removed, and requests for `sw.js` are denied in this test build. This prevents a previously cached production guide or Service Worker from overriding the PR-pinned education code. All other app assets continue to load from the published PWA on GitHub Pages.

The education pilot hides the native CODAL probe and does not install the native CODAL or backup-export bridges. It does not validate the PR's Service Worker cache rotation or offline behavior; those require a separate post-deployment browser/PWA check. Its WebView storage is isolated to the separate Android package and is not shared with Chrome's PWA storage. Use it only to inspect the education module; do not import real holdings or perform backup/restore operations in this test app.
