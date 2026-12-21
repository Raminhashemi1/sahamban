'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {pages,extractAttachmentUrls,run}=require('./codal-1502445-official-attachment-v1.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const good='https://codal.ir/Reports/DownloadFile.aspx?id=ABCDEF123%3D%3D';
test('attachment extractor accepts exact legacy CODAL hs/ft/let links and rejects altered metadata',()=>{
 const legacy='https://codal.ir/DownloadFile.aspx?hs=AbCdEf1234567890%3D%3D&ft=1005&let=6';
 assert.deepEqual(extractAttachmentUrls(Buffer.from('<a href="/DownloadFile.aspx?hs=AbCdEf1234567890%3D%3D&amp;ft=1005&amp;let=6">PDF</a>')),[legacy]);
 for(const bad of [
  '<a href="/DownloadFile.aspx?hs=AbCdEf1234567890%3D%3D&amp;ft=1004&amp;let=6">x</a>',
  '<a href="/DownloadFile.aspx?hs=AbCdEf1234567890%3D%3D&amp;ft=1005&amp;let=6&amp;extra=1">x</a>',
  '<a href="https://evil.example/DownloadFile.aspx?hs=AbCdEf1234567890%3D%3D&amp;ft=1005&amp;let=6">x</a>',
  '<a href="/DownloadFile.aspx?hs=AbCdEf1234567890%3D%3D&amp;ft=1005&amp;let=0">x</a>'
 ])assert.deepEqual(extractAttachmentUrls(Buffer.from(bad)),[]);
});
test('only exact official attachment anchors and inert CODAL grid rows are discovered, with deduplication',()=>{
  const html='<a href="/Reports/DownloadFile.aspx?id=ABCDEF123%3D%3D">PDF</a>'+
    '<a href="'+good+'">same</a><script>var x=\'<a href="/Reports/DownloadFile.aspx?id=BADFAKE123">x</a>\'</script>'+
    '<!-- <a href="/Reports/DownloadFile.aspx?id=BADCOMMENT123">x</a> -->'+
    '<a href="https://evil.example/Reports/DownloadFile.aspx?id=BAD123456">x</a>'+
    '<a href="/Reports/DownloadFile.aspx?id=BAD123456&amp;url=x">x</a>'+
    '<a href="/Reports/DownloadFile.aspx?id=BAD123456&amp;id=ABCDEF123">x</a>';
  const codalGrid='<table id="dgAttachmentList"><tr class="GridItem" onclick="window.open(&#39;DownloadFile.aspx?id=ABCDEF123%3D%3D&#39;);"><td><img src="../Images/pdf.gif"></td></tr></table>';
  assert.deepEqual(extractAttachmentUrls(Buffer.from(codalGrid)),[good]);
  const executable='<tr onclick="window.open(&#39;DownloadFile.aspx?id=ABCDEF123%3D%3D&#39;);alert(1)"><td>bad</td></tr>';
  assert.deepEqual(extractAttachmentUrls(Buffer.from(executable)),[]);
  assert.deepEqual(extractAttachmentUrls(Buffer.from(html)),[good]);
});
async function scenario(index,deny=false){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'codal-1502445-'));
  const calls=[];
  try{
    const report=await run({appName:'sahamban-codal-relay',token:'test-token-0123456789-abcdefghijklmnop',outputDir:dir,fetchImpl:async url=>{
      calls.push(url);
      const u=new URL(url),role=u.pathname.split('/').pop();
      const h={'x-sahamban-relay-transport':'iran','x-sahamban-relay-source':'CODAL_DIRECT','x-sahamban-relay-upstream-status':'200'};
      if(role==='decision'||role==='attachments'){
        if(deny)return new Response('',{status:429});
        const bytes=Buffer.from(role==='decision'?'<html>decision</html>':index);
        return new Response(bytes,{headers:{...h,'content-type':'application/octet-stream','x-sahamban-relay-upstream-url':pages[role],'x-sahamban-relay-original-content-type':'text/html','x-sahamban-relay-payload-sha256':sha(bytes)}});
      }
      assert.equal(u.pathname,'/v1/codal/document');assert.equal(u.searchParams.get('url'),good);
      const bytes=Buffer.from('%PDF-1.7 fixture');
      return new Response(bytes,{headers:{...h,'content-type':'application/pdf','x-sahamban-relay-upstream-url':good,'x-sahamban-relay-document-format':'PDF','x-sahamban-relay-document-sha256':sha(bytes)}});
    }});
    return {report,calls,files:fs.readdirSync(dir)};
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('exact official pages and a single advertised PDF are preserved without legal or financial promotion',async()=>{
  const {report,calls,files}=await scenario('<a href="'+good+'">PDF</a>');
  assert.equal(report.status,'BOTH_OFFICIAL_PAGES_CAPTURED');
  assert.equal(report.attachments[0].status,'OFFICIAL_PDF_BYTES_CAPTURED');
  assert.equal(calls.length,3);assert.equal(files.length,4);
  for(const k of ['substantiveMeetingVerified','legalRegistrationDateVerified','effectiveExDateVerified','priceAdjustmentAllowed','totalReturnApproved'])assert.equal(report[k],false);
});
test('no links or ambiguous listing never causes arbitrary downloads; denial stops',async()=>{
  for(const index of ['<html>no links</html>',[1,2,3].map(i=>'<a href="/Reports/DownloadFile.aspx?id=ABCDEF123'+i+'">x</a>').join('')]){
    const {report,calls}=await scenario(index);
    assert.equal(report.attachments.length,0);assert.equal(calls.length,2);
  }
  const {report,calls}=await scenario('',true);
  assert.equal(report.status,'INCOMPLETE');assert.equal(calls.length,1);
});
