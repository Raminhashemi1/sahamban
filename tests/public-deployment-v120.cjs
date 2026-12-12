'use strict';
// v120: public deployment smoke test. Only verifies publicly served PWA assets.
// Does not assert installation on hardware, live prices, alerts or financial correctness.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const origin = process.env.SAHAMBAN_PUBLIC_ORIGIN || 'https://raminhashemi1.github.io/sahamban/';
const base = new URL(origin);
assert.equal(base.protocol, 'https:', 'public PWA must use HTTPS');
const report = {
  version: 120, kind: 'public-deployment-smoke', origin: base.href,
  physical_device: false, actual_installation: false,
  market_data_verified: false, checks: [], status: 'RUNNING'
};
async function fetchAsset(relative) {
  const url = new URL(relative, base);
  assert.equal(url.origin, base.origin);
  const response = await fetch(url, {
    redirect: 'follow', cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    headers: { 'accept': '*/*' }
  });
  assert.equal(response.status, 200, url.href + ' returned ' + response.status);
  assert.equal(new URL(response.url).origin, base.origin, 'unexpected cross-origin redirect');
  return { response, bytes: Buffer.from(await response.arrayBuffer()) };
}
async function fetchAssetUntil(relative, predicate, attempts = 18, delayMs = 5000) {
  let latest;
  for (let attempt = 0; attempt < attempts; attempt++) {
    latest = await fetchAsset(relative);
    if (predicate(latest.bytes)) return latest;
    if (attempt + 1 < attempts) await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  throw new Error('Published asset did not reach the expected deployment version: ' + relative);
}
function check(condition, label) { assert.ok(condition, label); report.checks.push(label); }
async function main() {
  const { bytes: index } = await fetchAssetUntil(
    'index.html',
    bytes => bytes.toString('utf8').includes('codal-disclosure-v137.js?v=163.1')
  );
  check(index.toString('utf8').includes('install.html'), 'public app links to installation entry');
  const publicIndex = index.toString('utf8');
  check(publicIndex.includes('ارتباط با تیم پشتیبانی سهمینو'), 'public homepage contains visible support section');
  check(publicIndex.includes('https://docs.google.com/forms/d/e/1FAIpQLScLtdgbGchTCyV1MKRolf-JVIfiyd2wRnvhgEb4AIvHTlS44w/viewform'), 'public support section links to the feedback form');
  check(publicIndex.includes('./privacy.html') && publicIndex.includes('سیاست حریم خصوصی سهمینو'),
    'public homepage links to the privacy policy');
  check(publicIndex.includes('codal-disclosure-v137.js?v=163.1'),
    'public homepage loads the Android-native CODAL bridge module version 163.1');
  const { bytes: codalModuleBytes } = await fetchAsset('codal-disclosure-v137.js?v=163.1');
  const codalModule = codalModuleBytes.toString('utf8');
  check(codalModule.includes('nativeBridge:win.sahambanNativeCodal') &&
    codalModule.includes("response.transport==='ANDROID_NATIVE'"),
    'published CODAL module invokes the origin-scoped Android native bridge');
  const { bytes: codalProbeBytes } = await fetchAsset('codal-mobile-origin-test.html');
  const codalProbe = codalProbeBytes.toString('utf8');
  check(codalProbe.includes('آزمون اتصال مستقیم کدال') && codalProbe.includes('https://cdn.tsetmc.com') &&
    codalProbe.includes('credentials:\'omit\'') && codalProbe.includes('GetAttachmentContentFileByTracingNoAndRowOrder'),
    'public mobile CODAL CORS probe is deployed with fixed-host read-only checks');
  const { bytes: privacy } = await fetchAsset('privacy.html');
  const privacyText = privacy.toString('utf8');
  check(privacyText.includes('TSETMC') && privacyText.includes('CODAL') &&
    privacyText.includes('Google Forms') && privacyText.includes('localStorage'),
    'public privacy policy describes local storage and known external services');
  check(privacyText.includes('رمزنگاری نمی‌شود') && privacyText.includes('not encrypted'),
    'public privacy policy clearly discloses unencrypted JSON backups');
  const { bytes: install } = await fetchAsset('install.html');
  const installText = install.toString('utf8');
  check(/نصب سهمینو/.test(installText) && /Add to Home Screen/.test(installText),
    'public Persian install instructions for Android/iPhone');
  check(/serviceWorker\.register/.test(installText), 'public install page registers service worker');
  const { bytes: manifestBytes } = await fetchAsset('manifest.webmanifest');
  const manifest = JSON.parse(manifestBytes.toString('utf8'));
  check(manifest.display === 'standalone' && manifest.lang === 'fa' &&
    manifest.dir === 'rtl' && manifest.start_url === './' && manifest.scope === './',
    'public manifest install configuration');
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(x => x.sizes === size + 'x' + size && x.type === 'image/png');
    assert.ok(icon, 'manifest missing ' + size + 'px PNG');
    const { bytes } = await fetchAsset(icon.src);
    check(bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a' &&
      bytes.readUInt32BE(16) === size && bytes.readUInt32BE(20) === size,
      'public ' + size + 'px PNG has correct signature/dimensions');
  }
  const { bytes: swBytes } = await fetchAsset('sw.js');
  const sw = swBytes.toString('utf8');
  check(sw.includes('./install.html') && sw.includes('./index.html') && sw.includes('./privacy.html'),
    'public service worker includes install and app shell');
  const { bytes: appJs } = await fetchAsset('app.js');
  check(appJs.length > 1000, 'public application JavaScript is nonempty');
  report.status = 'PASS_PUBLIC_ASSETS_ONLY';
  console.log('PASS: published PWA files available over HTTPS; device and market checks remain open');
}
main().catch(error => {
  report.status = 'FAIL'; report.error = String(error.stack || error);
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  fs.mkdirSync('test-artifacts', {recursive:true});
  fs.writeFileSync('test-artifacts/public-deployment-v120.json', JSON.stringify(report,null,2)+'\n');
});
