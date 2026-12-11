'use strict';
// A live-source gate, separate from unit-test success. It requires real official-host transport.
const fs=require('node:fs');
const requirements=[
 ['direct Codal search','test-artifacts/codal-v136.json','SEARCH_METADATA_VALIDATED'],
 ['official ReportList page','test-artifacts/codal-official-web-v158.json','OFFICIAL_REPORT_LIST_HTML_RECEIVED_UNVERIFIED'],
 ['official Excel bytes','test-artifacts/codal-official-document-v143.json','OFFICIAL_URL_RESPONSE_HASHED_UNVERIFIED']
];
const results=requirements.map(([label,path,expected])=>{
 let actual='MISSING_ARTIFACT';
 try{const stat=fs.statSync(path);if(stat.size>0&&stat.size<=128*1024){const data=JSON.parse(fs.readFileSync(path,'utf8'));actual=String(data.status||'MISSING_STATUS');}}
 catch{}
 return {label,expected,actual,passed:actual===expected};
});
for(const r of results)console.log((r.passed?'PASS':'BLOCKED')+' '+r.label+': expected='+r.expected+' actual='+r.actual);
const blockers=results.filter(r=>!r.passed).map(r=>r.label+':'+r.actual);
console.log('CODAL_OFFICIAL_SOURCE_GATE: '+(blockers.length?'BLOCKED':'TRANSPORT_READY'));
console.log('CODAL_OFFICIAL_SOURCE_BLOCKERS: '+JSON.stringify(blockers));
if(blockers.length)process.exitCode=1;
