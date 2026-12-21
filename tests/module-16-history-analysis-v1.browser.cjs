'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

async function main() {
  const root = process.cwd();
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const requested = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
    const full = path.resolve(root, requested);
    if (!full.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(full, (error, data) => {
      if (error) { res.writeHead(404).end(); return; }
      const type = full.endsWith('.js') ? 'text/javascript' :
        full.endsWith('.css') ? 'text/css' :
        full.endsWith('.html') ? 'text/html;charset=utf-8' :
        full.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type });
      res.end(data);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', { waitUntil: 'load' });
    await page.locator('#sahambanModulesV87 a[href="#historicalSectionV87"]').click();
    await page.waitForFunction(() => {
      const section = document.getElementById('historicalSectionV87');
      return section && section.hidden === false;
    });

    const rows = ['date,close'];
    for (let day = 15; day >= 1; day--) {
      rows.push('2026-12-' + String(day).padStart(2, '0') + ',' + (1000 + day));
    }
    await page.locator('#historyFile').setInputFiles({
      name: 'reversed-history.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(rows.join('\n'), 'utf8')
    });
    await page.waitForFunction(() => document.getElementById('analysisResult')?.textContent.includes('ردیف‌ها بر اساس ستون تاریخ از قدیم به جدید'));
    const result = await page.locator('#analysisResult').innerText();
    const latest = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(1015);
    assert.match(result, /ردیف‌ها بر اساس ستون تاریخ از قدیم به جدید مرتب شدند/);
    assert.ok(result.includes('آخرین قیمت: ' + latest), 'latest price must be the newest dated CSV row');
    assert.match(result, /مبنای خام یا تعدیل‌شده قیمت از روی این فایل تأیید نمی‌شود/);
    assert.match(result, /این مشاهدات به‌تنهایی سیگنال معامله نیستند/);

    const adjustedCloseRows = ['date,adjclose'];
    for (let day = 15; day >= 1; day--) {
      adjustedCloseRows.push('2026-12-' + String(day).padStart(2, '0') + ',' + (2000 + day));
    }
    await page.locator('#historyFile').setInputFiles({
      name: 'adjusted-close-history.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(adjustedCloseRows.join('\n'), 'utf8')
    });
    await page.waitForFunction(() => document.getElementById('analysisResult')?.textContent.includes('مبنای خام یا تعدیل‌شده قیمت از روی این فایل تأیید نمی‌شود'));
    const adjustedResult = await page.locator('#analysisResult').innerText();
    assert.match(adjustedResult, /این مشاهدات به‌تنهایی سیگنال معامله نیستند/);
    assert.ok(adjustedResult.includes('آخرین قیمت: ' + new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(2015)),
      'adjclose values are analyzed as supplied and are not silently re-labelled as raw or attested prices');

    assert.match(await page.locator('#priceChart').innerHTML(), /<polyline/);

    const ambiguousColumns = ['date,close,adjclose'];
    for (let day = 1; day <= 15; day++) {
      const date = '2026-12-' + String(day).padStart(2, '0');
      ambiguousColumns.push(date + ',' + (1000 + day) + ',' + (2000 + day));
    }
    await page.locator('#historyFile').setInputFiles({
      name: 'ambiguous-close-columns.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(ambiguousColumns.join('\n'), 'utf8')
    });
    await page.waitForFunction(() => document.getElementById('analysisResult')?.textContent.includes('بیش از یک ستون قیمت پایانی'));
    assert.match(await page.locator('#historyFileStatus').innerText(), /فایل خوانده شد، اما داده‌های آن معتبر نیستند/);
    assert.equal((await page.locator('#priceChart').innerHTML()).trim(), '');

    const duplicateFile = ['date,close'];
    for (let day = 1; day <= 7; day++) {
      duplicateFile.push('2026-12-' + String(day).padStart(2, '0') + ',' + (1000 + day));
    }
    duplicateFile.push('2026-12-08,1008', '2026-12-08,9999');
    for (let day = 9; day <= 14; day++) {
      duplicateFile.push('2026-12-' + String(day).padStart(2, '0') + ',' + (1000 + day));
    }
    await page.locator('#historyFile').setInputFiles({
      name: 'duplicate-history.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(duplicateFile.join('\n'), 'utf8')
    });
    await page.waitForFunction(() => document.getElementById('analysisResult')?.textContent.includes('تاریخ تکراری در فایل تاریخی'));
    assert.match(await page.locator('#historyFileStatus').innerText(), /فایل خوانده شد، اما داده‌های آن معتبر نیستند/);
    assert.equal((await page.locator('#priceChart').innerHTML()).trim(), '');


    const duplicate = ['date,close'];
    for (let i = 0; i < 15; i++) duplicate.push('2026-12-01,' + (1000 + i));
    await page.locator('#historyText').fill(duplicate.join('\n'));
    await page.locator('#analyze').click();
    assert.match(await page.locator('#analysisResult').innerText(), /تاریخ تکراری/);
    assert.equal((await page.locator('#priceChart').innerHTML()).trim(), '');

    await page.locator('#historyText').fill(Array.from({ length: 15 }, (_, i) => String(2000 + i)).join('\n'));
    await page.locator('#analyze').click();
    assert.match(await page.locator('#analysisResult').innerText(), /ستون تاریخ وجود ندارد؛ ترتیب ورودی حفظ شد/);
    console.log('PASS module 16 browser: close/adjclose CSV upload, explicit unverified price-basis and no-signal disclosure, ambiguous price-column rejection, duplicate-date file rejection, manual duplicate rejection, and manual order disclosure');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});


