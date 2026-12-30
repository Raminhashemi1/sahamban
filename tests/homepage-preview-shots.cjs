'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

async function main(){
 const root=process.cwd();
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const requested=pathname==='/'?'index.html':decodeURIComponent(pathname.slice(1));
  const full=path.resolve(root,requested);
  if(!full.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(full,(err,data)=>{
   if(err){res.writeHead(404).end();return;}
   const type=full.endsWith('.js')?'text/javascript':full.endsWith('.css')?'text/css':
    full.endsWith('.webmanifest')?'application/manifest+json':full.endsWith('.svg')?'image/svg+xml':
    full.endsWith('.html')?'text/html;charset=utf-8':'application/octet-stream';
   res.writeHead(200,{'Content-Type':type});res.end(data);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext({
   viewport:{width:430,height:1150},
   deviceScaleFactor:1,
   isMobile:true,
   hasTouch:true,
   serviceWorkers:'block'
  });
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'load'});
  await page.waitForFunction(()=>document.querySelectorAll('#sahambanModulesV87 .sahamban-module-v87').length===18,{timeout:20000});
  await page.evaluate(()=>document.fonts?.ready);
  await page.waitForTimeout(800);
  const numbers=await page.locator('#sahambanModulesV87 .sahamban-module-number-v87').allTextContents();
  assert.deepEqual(numbers,[
   'ماژول ۰۱','ماژول ۰۲','ماژول ۰۳','ماژول ۰۴','ماژول ۰۵','ماژول ۰۶',
   'ماژول ۰۷','ماژول ۰۸','ماژول ۰۹','ماژول ۱۰','ماژول ۱۱','ماژول ۱۲',
   'ماژول ۱۳','ماژول ۱۴','ماژول ۱۵','ماژول ۱۶','ماژول ۱۷','ماژول ۱۸'
  ]);
  const geometry=await page.locator('#sahambanModulesV87 .sahamban-module-v87').evaluateAll(cards=>cards.map(card=>{
   const link=card.querySelector('.sahamban-module-link-v87');
   const badge=link.querySelector('.sahamban-module-number-v87').getBoundingClientRect();
   const linkRect=link.getBoundingClientRect();
   const content=[...link.querySelectorAll('.sahamban-module-icon-v87,strong,small')].map(el=>el.getBoundingClientRect());
   return {badgeBottom:badge.bottom,contentTop:Math.min(...content.map(rect=>rect.top)),withinCard:badge.top>=linkRect.top&&badge.bottom<=linkRect.bottom&&badge.left>=linkRect.left&&badge.right<=linkRect.right};
  }));
  assert.ok(geometry.every(item=>item.badgeBottom+1<item.contentTop),'module number badges must stay above and clear of card content: '+JSON.stringify(geometry));
  assert.ok(geometry.every(item=>item.withinCard),'module number badges must remain inside their cards');
  const out=path.join(root,'test-artifacts','homepage-preview');
  fs.mkdirSync(out,{recursive:true});
  const cards=page.locator('#sahambanModulesV87 .sahamban-module-v87');
  const shots=[
   {file:'01-home-top.png',index:0,top:true},
   {file:'02-home-middle.png',index:0,top:false},
   {file:'03-home-bottom.png',index:8,top:false}
  ];
  for(const shot of shots){
   if(shot.top){await page.evaluate(()=>window.scrollTo(0,0));}
   else{
    const y=await cards.nth(shot.index).evaluate(el=>el.getBoundingClientRect().top+window.scrollY);
    await page.evaluate(y=>window.scrollTo(0,Math.max(0,y-105)),y);
   }
   await page.waitForTimeout(250);
   await page.screenshot({path:path.join(out,shot.file),fullPage:false,animations:'disabled'});
   process.stdout.write('Saved '+shot.file+'\n');
  }
  await context.close();
  process.stdout.write('Verified 18 Persian module badges and captured 3 mobile homepage views.\n');
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
