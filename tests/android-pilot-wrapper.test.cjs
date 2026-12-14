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
});

test('primary Android debug APK defaults to the public Sahmino homepage, not a test route',()=>{
 const gradle=read('android-pilot/app/build.gradle');
 const marker="providers.gradleProperty('sahminoStartUrl').getOrElse('";
 const urlStart=gradle.indexOf(marker),urlEnd=gradle.indexOf("')",urlStart+marker.length);
 const defaultUrl=urlStart>=0&&urlEnd>urlStart?gradle.slice(urlStart+marker.length,urlEnd):undefined;
 assert.equal(defaultUrl,'https://raminhashemi1.github.io/sahamban/');
 const java=read('android-pilot/app/src/main/java/ir/sahamban/pilot/MainActivity.java');
 assert.ok(java.includes('webView.loadUrl(START_URL)'));
 const workflow=read('.github/workflows/android-pilot-debug.yml');
 const start=workflow.indexOf('name: Build TEST-ONLY debug APK');
 const end=workflow.indexOf('name: Verify primary Sahmino homepage APK',start);
 assert.ok(start>=0&&end>start,'primary APK build step must be identifiable');
 const primaryStep=workflow.slice(start,end);
 assert.ok(primaryStep.includes('-PsahminoDebugApplicationIdSuffix=.codal2'));
 assert.doesNotMatch(primaryStep,/sahminoStartUrl|saf-acceptance-test\\.html|codal-mobile-origin-test\\.html/);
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
 for(const guard of [
  'installCodalMessageListener()','WebViewCompat.addWebMessageListener',
  '"sahambanNativeCodal"','https://search.codal.ir/api/search/v2/q',
  'connection.setInstanceFollowRedirects(false)','connection.setConnectTimeout(10000)',
  'connection.setReadTimeout(15000)','2 * 1024 * 1024',
  'CODAL_DIRECT','originVerified','fallbackUsed'
 ])assert.ok(java.includes(guard),guard);
 assert.doesNotMatch(java,/addJavascriptInterface/);
 assert.ok(java.indexOf('reportBackupResult("saved")')>java.indexOf('catch (Exception error)'));
 const readme=read('android-pilot/README.md');
 assert.doesNotMatch(readme,/Backup export\s+and downloads are NOT yet verified/);
 assert.match(readme,/WebMessageListener/);
 assert.match(readme,/256 KiB/);
});

test('Android release uses the permanent ID and owner-injected signing credentials only',()=>{
 const build=read('android-pilot/app/build.gradle');
 assert.ok(build.includes("applicationId 'ir.sahmino.app'"));
 assert.ok(build.includes("getOrElse('.pilot')"));
 assert.ok(build.includes("applicationIdSuffix debugApplicationIdSuffix"));
 const debugWorkflow=read('.github/workflows/android-pilot-debug.yml');
 assert.ok(debugWorkflow.includes("-PsahminoDebugApplicationIdSuffix=.saf"));
 assert.ok(debugWorkflow.includes("-PsahminoDebugApplicationIdSuffix=.codal2"));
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

test('Android CODAL bridge is wired to the PWA page loaded by the APK',()=>{
 const gradle=read('android-pilot/app/build.gradle');
 assert.ok(gradle.includes("pilotStartUrl.startsWith('https://raminhashemi1.github.io/sahamban/')"));
 const html=read('index.html');
 const js=read('codal-disclosure-v137.js');
 assert.ok(html.includes('codal-disclosure-v137.js?v=163.1'));
 assert.ok(js.includes('nativeBridge:win.sahambanNativeCodal'));
 assert.ok(js.includes("response.transport==='ANDROID_NATIVE'"));
 const java=read('android-pilot/app/src/main/java/ir/sahamban/pilot/MainActivity.java');
 assert.ok(java.includes('String query = "Symbol=" + encoded + "&PageNumber=1";'));
 assert.ok(java.includes('letters == null || letters.length() > 100'));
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

test('education-only Android pilot pins PR learning assets without deploying or exposing native bridges',()=>{
 const gradle=read('android-pilot/app/build.gradle');
 assert.ok(gradle.includes('sahminoLearningPilot'));
 assert.ok(gradle.includes("buildConfigField 'boolean', 'SAHMINO_LEARNING_PILOT'"));
 assert.ok(gradle.includes('prepareLearningPilotAssets'));
 assert.ok(gradle.includes("rootProject.file('../index.html')"));
 assert.ok(gradle.includes("rootProject.file('../learning-v128.js')"));
 assert.ok(gradle.includes("rootProject.file('../app.js')"));
 assert.ok(gradle.includes('Expected exactly one Service Worker registration'));
 const html=read('index.html');
 const guide=read('learning-v128.js');
 assert.ok(html.includes('learning-v128.js?v=130.4'));
 assert.ok(html.includes('.sb128-actions'));
 for(const forbidden of ['localStorage','sessionStorage','indexedDB','fetch(','XMLHttpRequest','sendBeacon'])
  assert.ok(!guide.includes(forbidden),'education guide must remain read-only: '+forbidden);
 const app=read('app.js');
 const swRegistration="if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));";
 assert.equal(app.split(swRegistration).length-1,1,'test asset generation must find exactly one Service Worker registration to remove');
 const java=read('android-pilot/app/src/main/java/ir/sahamban/pilot/MainActivity.java');
 assert.ok(java.includes('interceptLearningPilotAsset'));
 assert.ok(java.includes('BuildConfig.SAHMINO_LEARNING_PILOT'));
 assert.ok(java.includes('"raminhashemi1.github.io"'));
 for(const path of ['/sahamban/','/sahamban/index.html','/sahamban/learning-v128.js','/sahamban/app.js','/sahamban/sw.js'])
  assert.ok(java.includes('"'+path+'"'),'missing exact education overlay path '+path);
 assert.ok(java.includes('learningPilotNotFound()'));
 assert.ok(java.includes('if (!BuildConfig.SAHMINO_LEARNING_PILOT) {\n            installBackupMessageListener();\n            installCodalMessageListener();\n        }'));
 const workflow=read('.github/workflows/android-pilot-debug.yml');
 assert.ok(workflow.includes('sahminoDebugApplicationIdSuffix=.learning'));
 assert.ok(workflow.includes('sahminoLearningPilot=true'));
 assert.ok(workflow.includes('educationSectionV128'));
 assert.ok(workflow.includes("package: name='ir.sahmino.app.learning'"));
 assert.ok(workflow.includes('sahmino-learning-education-debug-TEST-ONLY'));
 assert.ok(workflow.includes('aapt dump badging'));
});
