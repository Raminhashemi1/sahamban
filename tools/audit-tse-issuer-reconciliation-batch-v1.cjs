'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {TextDecoder}=require('node:util');
const {auditCaptureBuffer}=require('./audit-tse-industry-capture-v1.cjs');
const issuerReconciliation=require('../tse-issuer-reconciliation-v1.js');

const BATCH_SCHEMA='sahamban.tse-issuer-reconciliation-batch.v1';
const MAX_RECONCILIATION_BYTES=5*1024*1024;
const MAX_RECONCILIATIONS=10000;
const ACCEPTED_CAPTURE_STATUSES=new Set(['NORMALIZED_REVIEW_ONLY','REVIEW_REQUIRED_SYMBOL_COLLISIONS']);
const SUCCESS_RECORD_STATUSES=new Set([
 'READY_FOR_SECOND_REVIEW',
 'MANUAL_ATTESTATION_COMPLETE_PENDING_ALLOWLIST',
 'NON_ORDINARY_SECURITY'
]);
const USAGE=[
 'Usage:',
 '  node tools/audit-tse-issuer-reconciliation-batch-v1.cjs --input <MarketWatchCash.json> --reconciliations <manual-reconciliation.json> --retrieved-at <ISO-8601-with-timezone> [--source-updated-at <ISO-8601-with-timezone>]',
 '',
 'The tool reads two local private files, normalizes the exact capture bytes,',
 'and checks each manual reconciliation against the normalized ISIN row.',
 'It makes no network requests and never writes, copies, deletes, or echoes',
 'either raw input file. Output is a review report only; peer eligibility and',
 'trading signals remain disabled.'
].join('\n');

function parseArgs(argv){
 const values={};
 const allowed=new Set(['--input','--reconciliations','--retrieved-at','--source-updated-at']);
 for(let i=0;i<argv.length;i+=1){
  const key=argv[i];
  if(key==='--help'||key==='-h')return {help:true};
  if(!allowed.has(key))throw new Error('UNKNOWN_ARGUMENT');
  if(Object.prototype.hasOwnProperty.call(values,key))throw new Error('DUPLICATE_ARGUMENT');
  const value=argv[i+1];
  if(typeof value!=='string'||value.length===0||value.startsWith('--'))throw new Error('ARGUMENT_VALUE_REQUIRED');
  values[key]=value;i+=1;
 }
 if(!values['--input'])throw new Error('INPUT_PATH_REQUIRED');
 if(!values['--reconciliations'])throw new Error('RECONCILIATIONS_PATH_REQUIRED');
 if(!values['--retrieved-at'])throw new Error('RETRIEVED_AT_REQUIRED');
 return {
  inputPath:values['--input'],
  reconciliationsPath:values['--reconciliations'],
  retrievedAt:values['--retrieved-at'],
  sourceUpdatedAt:values['--source-updated-at']||null
 };
}

function readPrivateRegularFile(filePath,maxBytes){
 const absolute=path.resolve(filePath);
 const noFollow=fs.constants.O_NOFOLLOW;
 if(typeof noFollow!=='number')throw new Error('NOFOLLOW_NOT_SUPPORTED');
 let fd;
 try{
  const flags=fs.constants.O_RDONLY|noFollow|(fs.constants.O_NONBLOCK||0);
  fd=fs.openSync(absolute,flags);
  const before=fs.fstatSync(fd);
  if(!before.isFile())throw new Error('REGULAR_NON_SYMLINK_FILE_REQUIRED');
  if(before.size===0||before.size>maxBytes)throw new Error('FILE_SIZE_OUT_OF_RANGE');
  const buffer=fs.readFileSync(fd);
  const after=fs.fstatSync(fd);
  if(!after.isFile()||after.dev!==before.dev||after.ino!==before.ino||
   after.size!==before.size||buffer.length!==before.size){
   throw new Error('FILE_CHANGED_DURING_READ');
  }
  return buffer;
 }finally{
  if(fd!==undefined)fs.closeSync(fd);
 }
}

function parseUtf8Json(buffer){
 let decoded;
 try{decoded=new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
 catch{return {error:'INVALID_UTF8'};}
 try{return {value:JSON.parse(decoded)};}
 catch{return {error:'INVALID_JSON'};}
}

function validIsin(value){
 return typeof value==='string'&&/^IR[A-Z0-9]{10}$/.test(value.trim().toUpperCase());
}

function auditBatch(captureBuffer,reconciliationBuffer,metadata){
 const captureAudit=auditCaptureBuffer(captureBuffer,metadata);
 if(!captureAudit.normalization||!ACCEPTED_CAPTURE_STATUSES.has(captureAudit.status)){
  return {
   schema:BATCH_SCHEMA,status:'CAPTURE_NOT_READY',
   errors:['CAPTURE_MUST_NORMALIZE_WITHOUT_PARTIAL_ROWS',...(captureAudit.errors||[])],
   capture:captureAudit.capture?{
    sourceUrl:captureAudit.capture.sourceUrl,
    retrievedAt:captureAudit.capture.retrievedAt,
    byteLength:captureAudit.capture.byteLength,
    sha256:captureAudit.capture.sha256
   }:null,
   normalizationStatus:captureAudit.status,
   counts:null,results:[],
   assurance:{peerUniverseEligible:false,tradingSignalsEnabled:false}
  };
 }
 const parsed=parseUtf8Json(reconciliationBuffer);
 if(parsed.error){
  return {
   schema:BATCH_SCHEMA,status:'INVALID_RECONCILIATION_FILE',
   errors:[parsed.error],capture:{
    sourceUrl:captureAudit.capture.sourceUrl,
    retrievedAt:captureAudit.capture.retrievedAt,
    byteLength:captureAudit.capture.byteLength,
    sha256:captureAudit.capture.sha256
   },
   normalizationStatus:captureAudit.status,counts:null,results:[],
   assurance:{peerUniverseEligible:false,tradingSignalsEnabled:false}
  };
 }
 const batch=parsed.value;
 if(!batch||typeof batch!=='object'||Array.isArray(batch)||
  batch.schema!==BATCH_SCHEMA||!Array.isArray(batch.records)||
  batch.records.length===0||batch.records.length>MAX_RECONCILIATIONS){
  return {
   schema:BATCH_SCHEMA,status:'INVALID_RECONCILIATION_SCHEMA',
   errors:['BATCH_SCHEMA_OR_RECORD_COUNT_INVALID'],
   capture:{
    sourceUrl:captureAudit.capture.sourceUrl,
    retrievedAt:captureAudit.capture.retrievedAt,
    byteLength:captureAudit.capture.byteLength,
    sha256:captureAudit.capture.sha256
   },
   normalizationStatus:captureAudit.status,counts:null,results:[],
   assurance:{peerUniverseEligible:false,tradingSignalsEnabled:false}
  };
 }
 const snapshotRecords=captureAudit.normalization.records;
 const snapshotByIsin=new Map(snapshotRecords.map(row=>[row.instrumentId,row]));
 const submittedIds=batch.records.map(record=>record&&validIsin(record.instrumentId)?record.instrumentId.trim().toUpperCase():null);
 const frequencies=new Map();
 for(const id of submittedIds)if(id)frequencies.set(id,(frequencies.get(id)||0)+1);
 const results=[];
 let matched=0,unmatched=0,needsReview=0,rejected=0,nonOrdinary=0,ready=0,attested=0;
 for(let index=0;index<batch.records.length;index+=1){
  const record=batch.records[index];
  const id=submittedIds[index];
  if(!id){
   unmatched+=1;
   results.push({index,status:'INVALID_OR_MISSING_INSTRUMENT_ID',errors:['INSTRUMENT_ID_REQUIRED_OR_INVALID']});
   continue;
  }
  if(frequencies.get(id)>1){
   unmatched+=1;
   results.push({index,instrumentId:id,status:'DUPLICATE_RECONCILIATION_ISIN',errors:['DUPLICATE_RECONCILIATION_ISIN']});
   continue;
  }
  const snapshotRecord=snapshotByIsin.get(id);
  if(!snapshotRecord){
   unmatched+=1;
   results.push({index,instrumentId:id,status:'INSTRUMENT_NOT_FOUND_IN_CAPTURE',errors:['INSTRUMENT_NOT_FOUND_IN_CAPTURE']});
   continue;
  }
  matched+=1;
  const result=issuerReconciliation.reconcile(snapshotRecord,record);
  results.push({index,instrumentId:id,...result});
  if(SUCCESS_RECORD_STATUSES.has(result.status)){
   if(result.status==='READY_FOR_SECOND_REVIEW')ready+=1;
   else if(result.status==='MANUAL_ATTESTATION_COMPLETE_PENDING_ALLOWLIST')attested+=1;
   else if(result.status==='NON_ORDINARY_SECURITY')nonOrdinary+=1;
  }else if(result.status==='REJECTED_BY_HUMAN_REVIEW')rejected+=1;
  else needsReview+=1;
 }
 const success=unmatched===0&&needsReview===0&&rejected===0;
 const normalization=captureAudit.normalization;
 return {
  schema:BATCH_SCHEMA,
  status:success?'RECONCILIATION_REVIEW_COMPLETE':'PARTIAL_NEEDS_REVIEW',
  errors:[],
  capture:{
   sourceUrl:captureAudit.capture.sourceUrl,
   retrievedAt:captureAudit.capture.retrievedAt,
   sourceUpdatedAt:captureAudit.capture.sourceUpdatedAt,
   byteLength:captureAudit.capture.byteLength,
   sha256:captureAudit.capture.sha256,
   sha256ComputedFromExactInputBytes:true,
   rawInputModified:false,
   rawInputCopiedByTool:false,
   transportAuthenticity:'NOT_VERIFIED_BY_OFFLINE_TOOL'
  },
  normalizationStatus:normalization.status,
  counts:{
   snapshotRecords:normalization.records.length,
   submittedReconciliations:batch.records.length,
   matched,
   unmatched,
   readyForSecondReview:ready,
   manualAttestationCompletePendingAllowlist:attested,
   nonOrdinaryExcluded:nonOrdinary,
   needsReview,
   humanRejected:rejected,
   snapshotRowsWithoutSubmittedReconciliation:Math.max(0,normalization.records.length-matched)
  },
  results,
  assurance:{
   sourceAuthenticated:false,
   evidenceContentAuthenticated:false,
   reviewerIdentitiesAuthenticated:false,
   issuerIdentityVerified:false,
   ordinaryShareEligibilityVerified:false,
   classificationEffectiveDateVerified:false,
   peerUniverseEligible:false,
   tradingSignalsEnabled:false
  },
  note:'Batch completion means only that submitted local reconciliation records passed structural checks or were explicitly excluded. It does not authenticate source or evidence content, prove reviewer identity, establish legal issuer or security type, or approve peer-universe inclusion.'
 };
}

function exitCodeForReport(report){
 if(report.status==='RECONCILIATION_REVIEW_COMPLETE')return 0;
 if(report.status==='PARTIAL_NEEDS_REVIEW')return 1;
 return 2;
}

function main(argv,io=process){
 let args;
 try{args=parseArgs(argv);}
 catch(error){
  io.stderr.write(JSON.stringify({status:'INVALID_ARGUMENTS',error:error.message})+'\n');
  return 2;
 }
 if(args.help){io.stdout.write(USAGE+'\n');return 0;}
 let captureBuffer,reconciliationBuffer;
 try{
  captureBuffer=readPrivateRegularFile(args.inputPath,16*1024*1024);
  reconciliationBuffer=readPrivateRegularFile(args.reconciliationsPath,MAX_RECONCILIATION_BYTES);
 }catch(error){
  io.stderr.write(JSON.stringify({status:'PRIVATE_INPUT_READ_FAILED',error:error.code||error.message||'IO_ERROR'})+'\n');
  return 2;
 }
 const report=auditBatch(captureBuffer,reconciliationBuffer,args);
 io.stdout.write(JSON.stringify(report,null,2)+'\n');
 return exitCodeForReport(report);
}

if(require.main===module)process.exitCode=main(process.argv.slice(2));

module.exports=Object.freeze({
 BATCH_SCHEMA,MAX_RECONCILIATION_BYTES,MAX_RECONCILIATIONS,USAGE,
 parseArgs,readPrivateRegularFile,parseUtf8Json,auditBatch,exitCodeForReport,main
});
