'use strict';
// Preserve only exact official pages and explicitly advertised attachment links.
// Never execute HTML, guess attachment IDs or infer financial approval.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {buildRelayRoot,boundedResponseBytes}=require('./codal-iran-relay-document-capture-v1.cjs');
const {captureOfficialPdf}=require('./codal-iran-relay-registration-notice-capture-v1.cjs');
const pages=Object.freeze({
  decision:'https://codal.ir/Reports/Decision.aspx?LetterSerial=tF9P6ksoYoJWPgsT7jNMEg%3d%3d&rt=0&let=22&ct=0&ft=-1',
  attachments:'https://codal.ir/Reports/Attachment.aspx?LetterSerial=tF9P6ksoYoJWPgsT7jNMEg%3d%3d'
});
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function extractAttachmentUrls(bytes){
  // HTMLParser reads actual anchor attributes, not script strings or comments.
  // Never run source-page scripts. Limit to the known CODAL attachment downloader.
  const parser=String.raw`
import sys,json,re
from html.parser import HTMLParser
class Links(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links=[]
        self.inside_script=0
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style'): self.inside_script+=1
        if self.inside_script: return
        if tag=='a':
            href=[v for k,v in attrs if k=='href' and v]
            if len(href)==1: self.links.append(href[0])
        # CODAL's legacy attachment grid uses a literal window.open() on its
        # row rather than an <a href>. HTMLParser decodes &#39; in the attribute;
        # accept only one exact, inert call and never execute JavaScript.
        if tag=='tr':
            onclick=[v for k,v in attrs if k=='onclick' and v]
            if len(onclick)==1:
                match=re.fullmatch(r"""\s*window\.open\(\s*(['"])([^'"]{1,2048})\1\s*\)\s*;?\s*""",onclick[0])
                if match: self.links.append(match.group(2))
    def handle_endtag(self,tag):
        if tag in ('script','style') and self.inside_script: self.inside_script-=1
p=Links()
p.feed(sys.stdin.buffer.read().decode('utf-8',errors='replace'))
print(json.dumps(p.links))
`;
  const result=spawnSync('python3',['-c',parser],{input:bytes,encoding:'utf8',timeout:5000,maxBuffer:2*1024*1024});
  if(result.status!==0)throw Error('ATTACHMENT_HTML_PARSE_FAILED');
  const links=JSON.parse(result.stdout);
  const out=new Set();
  for(const raw of links){
    if(typeof raw!=='string'||raw.length>2048||/[\s\\\u0000-\u001f\u007f]/.test(raw))continue;
    let url;
    try{url=new URL(raw,pages.attachments);}catch{continue;}
    if(url.origin!=='https://codal.ir'||url.username||url.password||url.hash)continue;
    const pathname=url.pathname.toLowerCase();
    const idStyle=['/downloadfile.aspx','/reports/downloadfile.aspx'].includes(pathname)&&url.searchParams.size===1&&
      url.searchParams.getAll('id').length===1&&/^[A-Za-z0-9+/_=-]{8,256}$/.test(url.searchParams.get('id')||'');
    const legacyStyle=['/downloadfile.aspx','/reports/downloadfile.aspx'].includes(pathname)&&url.searchParams.size===3&&
      ['hs','ft','let'].every(k=>url.searchParams.getAll(k).length===1)&&
      /^[A-Za-z0-9+/_=-]{8,256}$/.test(url.searchParams.get('hs')||'')&&url.searchParams.get('ft')==='1005'&&
      /^[1-9]\\d{0,5}$/.test(url.searchParams.get('let')||'');
    if(!idStyle&&!legacyStyle)continue;
    out.add(url.href);
  }
  return [...out];
}
async function run({appName=process.env.LIARA_APP_NAME,token=process.env.CODAL_RELAY_TOKEN,fetchImpl=globalThis.fetch,outputDir=path.join('test-artifacts','codal-1502445-attachment-v1')}={}){
  const root=buildRelayRoot(appName);
  if(typeof token!=='string'||token.length<32)throw Error('CODAL_RELAY_TOKEN_INVALID');
  fs.mkdirSync(outputDir,{recursive:true});
  const report={schema:'sahamban.codal.1502445.attachment.v1',tracingNo:'1502445',checkedAt:new Date().toISOString(),pages:[],attachments:[],status:'INCOMPLETE',substantiveMeetingVerified:false,legalRegistrationDateVerified:false,effectiveExDateVerified:false,priceAdjustmentAllowed:false,totalReturnApproved:false};
  let index=null,denied=false;
  for(const [role,sourceUrl] of Object.entries(pages)){
    const row={role,sourceUrl,status:'INCOMPLETE'};report.pages.push(row);
    try{
      const response=await fetchImpl(root+'/v1/codal/1502445/'+role,{
        method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+token,Accept:'application/octet-stream'}
      });
      row.httpStatus=response.status;
      if(response.status!==200)throw Error('RELAY_HTTP_'+response.status);
      const h=response.headers;
      if(response.redirected||h.get('x-sahamban-relay-transport')!=='iran'||h.get('x-sahamban-relay-source')!=='CODAL_DIRECT'||
        h.get('x-sahamban-relay-upstream-status')!=='200'||h.get('x-sahamban-relay-upstream-url')!==sourceUrl||
        h.get('content-type')!=='application/octet-stream'||!['text/html','application/xhtml+xml'].includes(h.get('x-sahamban-relay-original-content-type')))throw Error('PROVENANCE_UNVERIFIED');
      const bytes=await boundedResponseBytes(response);
      if(!bytes||bytes.length>2*1024*1024||sha(bytes)!==h.get('x-sahamban-relay-payload-sha256'))throw Error('PAGE_BYTES_UNVERIFIED');
      row.file=role+'.html';row.byteCount=bytes.length;row.sha256=sha(bytes);
      fs.writeFileSync(path.join(outputDir,row.file),bytes);
      row.status='OFFICIAL_HTML_BYTES_CAPTURED';
      if(role==='attachments')index=bytes;
    }catch(error){row.error=String(error?.message||error).slice(0,160);if([401,403,429].includes(row.httpStatus)){denied=true;break;}}
  }
  if(index&&!denied){
    try{
      const urls=extractAttachmentUrls(index);
      report.advertisedAttachmentCount=urls.length;
      // Refuse ambiguous/broad listings. Maximum two exact advertised downloads.
      if(urls.length>2)report.attachmentDiscovery='TOO_MANY_CANDIDATES_MANUAL_REVIEW';
      else if(!urls.length)report.attachmentDiscovery='NO_LITERAL_ALLOWED_ATTACHMENT_LINKS';
      else for(const [i,sourceUrl] of urls.entries()){
        const row={sourceUrl,status:'INCOMPLETE'};report.attachments.push(row);
        try{
          const captured=await captureOfficialPdf({root,token,sourceUrl,fetchImpl,timeoutMs:30000});
          row.file='attachment-'+(i+1)+'.pdf';row.byteCount=captured.byteCount;row.sha256=captured.sha256;
          fs.writeFileSync(path.join(outputDir,row.file),captured.bytes);
          row.status='OFFICIAL_PDF_BYTES_CAPTURED';
        }catch(error){row.error=String(error?.message||error).slice(0,160);if(/_HTTP_(401|403|429)$/.test(row.error))break;}
      }
    }catch(error){report.attachmentDiscovery=String(error?.message||error).slice(0,160);}
  }
  report.status=report.pages.length===2&&report.pages.every(x=>x.status==='OFFICIAL_HTML_BYTES_CAPTURED')?'BOTH_OFFICIAL_PAGES_CAPTURED':'INCOMPLETE';
  fs.writeFileSync(path.join(outputDir,'capture.json'),JSON.stringify(report,null,2)+'\n');
  console.log('CODAL_1502445_ATTACHMENT: '+JSON.stringify(report));
  return report;
}
if(require.main===module)run().then(r=>{if(r.status!=='BOTH_OFFICIAL_PAGES_CAPTURED')process.exitCode=1;}).catch(e=>{console.error(String(e?.message||e).slice(0,160));process.exitCode=1;});
module.exports={pages,extractAttachmentUrls,run};
