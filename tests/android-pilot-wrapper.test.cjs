'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=(p)=>fs.readFileSync(p,'utf8');

test('SAF acceptance debug pilot is isolated from production data and uses the trusted path',()=>{
 const gradle=read('android-pilot/app/build.gradle');
 assert.match(gradle,/sahminoStartUrl/);
 assert.ok(gradle.includes("pilotStartUrl.startsWith('https://raminhashemi1.github.io/sahamban/')"));
 const java=read('android-pilot/app/src/main/java/ir/sahamban/pilot/MainActivity.java');
 assert.ok(java.includes('BuildConfig.SAHMINO_START_URL'));
 const page=read('saf-acceptance-test.html');
 assert.match(page,/SAHMINO-SAF-TEST-20261202-ONLY-SYNTHETIC/);
 assert.ok(page.includes('window.sahambanNativeBackup'));
 assert.ok(!page.includes('localStorage'));
 assert.ok(!page.includes('indexedDB'));
 assert.ok(!page.includes('fetch('));
 const workflow=read('.github/workflows/android-pilot-debug.yml');
 assert.ok(workflow.includes('saf-acceptance-test.html'));
 assert.match(workflow,/runs-on: ubuntu-24\.04/);
 assert.match(workflow,/arch: x86_64/);
 assert.match(workflow,/Enable KVM or allow emulator TCG fallback/);
 assert.match(workflow,/ANDROID_I_WANT_MY_TCG=yes/);
 assert.match(workflow,/emulator-boot-timeout: 900/);
 assert.match(workflow,/dns-server 8\.8\.8\.8,1\.1\.1\.1/);
 assert.match(workflow,/Verify published PWA DNS and HTTPS from runner host/);
 assert.ok(workflow.indexOf('name: sahmino-android-pilot-debug-UNSIGNED-FOR-STORE')<workflow.indexOf('name: Install and verify the live Sahmino PWA inside Android WebView emulator'));
 assert.match(workflow,/push:\s+branches:\s+- main/);
});

test('Android pilot allows internet only; forbids local-file, HTTP and automatic backup',()=>{
 const m=read('android-pilot/app/src/main/AndroidManifest.xml');
 assert.match(m,/android\.permission\.INTERNET/);
 assert.doesNotMatch(m,/android\.permission\.(READ_|WRITE_|CAMERA|RECORD_AUDIO|ACCESS_FINE_LOCATION)/);
 assert.match(m,/android:usesCleartextTraffic="false"/);
 assert.match(m,/android:allowBackup="false"/);
 assert.match(m,/android:icon="@drawable\/ic_launcher"/);
 assert.match(m,/android:roundIcon="@drawable\/ic_launcher"/);
 const icon=read('android-pilot/app/src/main/res/drawable/ic_launcher.xml');
 assert.ok(icon.includes('<vector'));
 assert.ok(icon.includes('viewportWidth="512"'));
 assert.match(icon,/64DEC4/);
 assert.match(icon,/F8C86A/);
 const productionLabel=read('android-pilot/app/src/main/res/values/strings.xml');
 const debugLabel=read('android-pilot/app/src/debug/res/values/strings.xml');
 assert.ok(productionLabel.includes('<string name="app_name">سهمینو</string>'));
 assert.ok(debugLabel.includes('<string name="app_name">سهمینو (آزمایشی)</string>'));
 assert.equal((m.match(/android:exported="true"/g)||[]).length,1);
 const java=read('android-pilot/app/src/main/java/ir/sahamban/pilot/MainActivity.java');
 const smoke=read('tests/android-pilot-emulator-smoke.sh');
 for(const guard of ['setAllowFileAccess(false)','setAllowContentAccess(false)',
  'setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW)',
  'setSafeBrowsingEnabled(true)','handler.cancel()','Intent.ACTION_OPEN_DOCUMENT'])
  assert.ok(java.includes(guard),guard);
 assert.ok(!java.includes('addJavascriptInterface'));
 for(const guard of [
  'WebViewCompat.addWebMessageListener','WebViewFeature.WEB_MESSAGE_LISTENER',
  'new HashSet<>(Arrays.asList("https://raminhashemi1.github.io"))',
  '!isMainFrame','isTrustedMainFrame(view, sourceOrigin)',
  'path.startsWith("/sahamban/")','Intent.ACTION_CREATE_DOCUMENT',
  'getContentResolver().openOutputStream','getContentResolver().openInputStream',
  'BackupFileVerifier.matches(input, pendingBackupBytes, MAX_BACKUP_BYTES)',
  'MAX_BACKUP_BYTES',
  'BACKUP_FILENAME_REGEX','validateBackupSnapshot(content)'
 ])assert.ok(java.includes(guard),guard);
 assert.match(java,/BACKUP_KEYS\.contains\(key\)/);
 assert.match(java,/sourceOrigin\.getHost\(\)/);
 assert.ok(java.indexOf('reportBackupResult("saved")')>java.indexOf('catch (Exception error)'));
 const readme=read('android-pilot/README.md');
 assert.match(readme,/package `ir\.sahmino\.app\.pilot2`/);
 assert.match(java,/PWA_DOM_ACCEPTANCE passed=/);
 assert.ok(java.includes("b.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});"));
 assert.ok(java.includes('r.top>=0&&r.bottom<=window.innerHeight'));
 assert.match(smoke,/sahmino-android-emulator-network\.txt/);
 assert.match(smoke,/PWA_MAIN_FRAME_ERROR_FINAL/);
 assert.ok(java.includes("location.hash='watchlistSection';"));
 assert.match(java,/view\.postDelayed\(\(\) ->/);
 assert.ok(java.includes("document.getElementById('watchlistSection')"));
 assert.match(java,/!s\.hidden/);
 assert.match(java,/BuildConfig\.DEBUG && TrustedNavigation\.isInternal\(url\)/);
 assert.match(java,/PWA_MAIN_FRAME_RETRY/);
 assert.match(java,/PWA_MAIN_FRAME_ERROR_FINAL/);
 assert.match(java,/MAX_MAIN_FRAME_RETRIES = 2/);
 assert.match(readme,/Android emulator acceptance — v170/);
 assert.doesNotMatch(readme,/Backup export\s+and downloads are NOT yet verified/);
 assert.match(readme,/WebMessageListener/);
 assert.match(readme,/256 KiB/);
});

test('Android release uses the permanent ID and owner-injected signing credentials only',()=>{
 const build=read('android-pilot/app/build.gradle');
 assert.ok(build.includes("applicationId 'ir.sahmino.app'"));
 assert.ok(build.includes("getOrElse('.pilot2')"));
 assert.ok(build.includes("applicationIdSuffix debugApplicationIdSuffix"));
 const debugWorkflow=read('.github/workflows/android-pilot-debug.yml');
 assert.ok(debugWorkflow.includes("-PsahminoDebugApplicationIdSuffix=.saf"));
 for(const envName of ['SAHMINO_RELEASE_STORE_FILE','SAHMINO_RELEASE_STORE_PASSWORD',
  'SAHMINO_RELEASE_KEY_ALIAS','SAHMINO_RELEASE_KEY_PASSWORD'])
  assert.ok(build.includes(envName),envName);
 assert.match(build,/signingConfigs\s*\{/);
 assert.match(build,/signingConfig signingConfigs\.release/);
 assert.doesNotMatch(build,/storePassword\s+['"][^'"]+['"]/);
 assert.doesNotMatch(build,/keyPassword\s+['"][^'"]+['"]/);
 assert.match(build,/sahminoVersionCode/);
 assert.match(build,/sahminoVersionName/);
 const debug=read('.github/workflows/android-pilot-debug.yml');
 assert.match(debug,/assembleDebug/);
 assert.doesNotMatch(debug,/assembleRelease|bundleRelease|publishRelease/);
 const release=read('.github/workflows/android-release.yml');
 assert.match(release,/workflow_dispatch:/);
 assert.doesNotMatch(release,/pull_request:|push:/);
 for(const secret of ['SAHMINO_RELEASE_KEYSTORE_BASE64','SAHMINO_RELEASE_STORE_PASSWORD',
  'SAHMINO_RELEASE_KEY_ALIAS','SAHMINO_RELEASE_KEY_PASSWORD'])
  assert.ok(release.includes(secret),secret);
 assert.match(release,/assembleRelease/);
 assert.match(release,/bundleRelease/);
 assert.ok(release.includes('/apksigner" verify'));
 assert.match(release,/sha256sum/);
 assert.match(release,/actions\/upload-artifact@v4/);
 assert.match(release,/production-release/);
});

test('support form uses main-frame navigation and external HTTPS browser policy',()=>{
 const html=read('index.html');
 const section=html.match(/<div[^>]*id="supportContactV1"[\s\S]*?<\/div>/);
 assert.ok(section);
 const link=section[0].match(/<a\b[^>]*>/);
 assert.ok(link);
 assert.match(link[0],/href="https:\/\/docs\.google\.com\/forms\/d\/e\/[^"]+\/viewform(?:\?[^"]*)?"/);
 assert.match(link[0],/target="_self"/);
 const java=read('android-pilot/app/src/main/java/ir/sahamban/pilot/MainActivity.java');
 assert.ok(java.includes('if (!request.isForMainFrame()) return false'));
 assert.ok(java.includes('TrustedNavigation.isInternal(target.toString())'));
 assert.ok(java.includes('Intent.ACTION_VIEW, target'));
 assert.ok(java.includes('Intent.CATEGORY_BROWSABLE'));
});
