'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');

function packageRoot(name){
 let dir=path.dirname(require.resolve(name));
 for(;;){
  const manifest=path.join(dir,'package.json');
  if(fs.existsSync(manifest)&&JSON.parse(fs.readFileSync(manifest,'utf8')).name===name)return dir;
  const parent=path.dirname(dir);if(parent===dir)throw new Error('PACKAGE_ROOT_NOT_FOUND '+name);dir=parent;
 }
}
const tesseractRoot=packageRoot('tesseract.js');
const coreRoot=packageRoot('tesseract.js-core');
const languageRoot=packageRoot('@tesseract.js-data/fas');
const image=fs.readFileSync(path.join(__dirname,'fixtures/persian-ocr-v156.png.b64'),'utf8').trim();
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/'){
  res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
  res.end('<!doctype html><html lang="fa"><head><meta charset="utf-8"></head><body><script src="/codal-pdf-ocr-v156.js"></script></body></html>');
  return;
 }
 if(url.pathname==='/codal-pdf-ocr-v156.js'){
  fs.readFile(path.join(root,'codal-pdf-ocr-v156.js'),(error,data)=>{
   if(error){res.writeHead(404).end();return;}
   res.writeHead(200,{'content-type':'application/javascript','cache-control':'no-store'});res.end(data);
  });
  return;
 }
 res.writeHead(404).end();
});
(async()=>{
 const external=[];
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage();
 page.setDefaultTimeout(180000);
 page.on('request',req=>{if(!req.url().startsWith(origin))external.push({url:req.url(),method:req.method(),postData:req.postData()});});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin===origin){await route.continue();return;}
  const packages=[
   ['/npm/tesseract.js@7.0.0/',tesseractRoot],
   ['/npm/tesseract.js-core@7.0.0/',coreRoot],
   ['/npm/@tesseract.js-data/fas@1.0.0/',languageRoot]
  ];
  const matched=packages.find(([prefix])=>u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith(prefix));
  if(matched){
   const relative=decodeURIComponent(u.pathname.slice(matched[0].length));
   const asset=path.resolve(matched[1],relative);
   if(!asset.startsWith(matched[1]+path.sep)){await route.abort();return;}
   try{
    const body=fs.readFileSync(asset),extension=path.extname(asset);
    const contentType=extension==='.js'?'application/javascript; charset=utf-8':
     extension==='.wasm'?'application/wasm':
     extension==='.gz'?'application/gzip':'application/octet-stream';
    await route.fulfill({status:200,contentType,headers:{'access-control-allow-origin':'*'},body});return;
   }catch{await route.abort();return;}
  }
  await route.abort();
 });
 try{
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Boolean(window.SahambanCodalPdfOcrV156?.loadTesseract));
  const result=await page.evaluate(async(base64)=>{
   const api=window.SahambanCodalPdfOcrV156;
   const engine=await api.loadTesseract(window);
   const worker=await engine.createWorker('fas',1,{
    workerPath:api.TESSERACT_WORKER,corePath:api.TESSERACT_CORE,langPath:api.TESSERACT_LANG,
    cachePath:'sahamban-tesseract-live-test-v156'
   });
   try{
    const img=new Image();img.src='data:image/png;base64,'+base64;await img.decode();
    const recognized=await worker.recognize(img);
    return {text:String(recognized?.data?.text||''),confidence:Number(recognized?.data?.confidence)};
   }finally{await worker.terminate();}
  },image);
  console.log('CODAL_TESSERACT_PERSIAN_RESULT '+JSON.stringify(result));
  assert.match(result.text,/گزارش\s+بررسی/,'real Persian model must recognize the fixture text');
  assert.ok(Number.isFinite(result.confidence)&&result.confidence>=50,'OCR confidence must exceed the minimum test threshold');
  assert.ok(external.length>=3,'Tesseract script, worker/core and Persian language data must be fetched from pinned local npm packages');
  assert.ok(external.every(x=>x.method==='GET'&&!x.postData),'OCR must not upload image/document bytes');
  console.log('PASS real Tesseract.js 7.0.0 Persian OCR in Chromium from pinned local npm packages; no document upload');
 }finally{
  await browser.close();await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
