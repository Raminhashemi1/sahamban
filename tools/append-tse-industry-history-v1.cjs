'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {
 createEmptyLedger,appendSnapshot
}=require('../tse-industry-history-v1.js');

const MAX_SNAPSHOT_BYTES=16*1024*1024;
const MAX_LEDGER_BYTES=128*1024*1024;
const USAGE=[
 'Usage:',
 '  node tools/append-tse-industry-history-v1.cjs --input <normalized-snapshot.json> --output <new-ledger.json> [--ledger <existing-ledger.json>]',
 '',
 'Reads local JSON only. The output path must not already exist.',
 'The existing ledger and snapshot are never modified.'
].join('\\n');

function parseArgs(argv){
 const result={inputPath:null,ledgerPath:null,outputPath:null,help:false};
 const seen=new Set();
 const valueFlags=new Map([['--input','inputPath'],['--ledger','ledgerPath'],['--output','outputPath']]);
 for(let i=0;i<argv.length;i++){
  const flag=argv[i];
  if(flag==='--help'||flag==='-h'){
   if(seen.has(flag))throw new Error('DUPLICATE_ARGUMENT');
   seen.add(flag);result.help=true;continue;
  }
  if(!valueFlags.has(flag))throw new Error('UNKNOWN_ARGUMENT');
  if(seen.has(flag))throw new Error('DUPLICATE_ARGUMENT');
  seen.add(flag);
  const value=argv[++i];
  if(typeof value!=='string'||!value.trim()||value.startsWith('--'))
   throw new Error('ARGUMENT_VALUE_REQUIRED');
  result[valueFlags.get(flag)]=value;
 }
 if(result.help)return result;
 if(!result.inputPath)throw new Error('INPUT_PATH_REQUIRED');
 if(!result.outputPath)throw new Error('OUTPUT_PATH_REQUIRED');
 if(path.resolve(result.inputPath)===path.resolve(result.outputPath))
  throw new Error('INPUT_OUTPUT_PATH_MUST_DIFFER');
 if(result.ledgerPath&&path.resolve(result.ledgerPath)===path.resolve(result.outputPath))
  throw new Error('LEDGER_OUTPUT_PATH_MUST_DIFFER');
 return result;
}
function readPrivateRegularFile(filePath,maxBytes){
 const absolute=path.resolve(filePath);
 const noFollow=fs.constants.O_NOFOLLOW;
 if(typeof noFollow!=='number')throw new Error('NOFOLLOW_NOT_SUPPORTED');
 let fd;
 try{
  const flags=fs.constants.O_RDONLY|noFollow|(fs.constants.O_NONBLOCK||0);
  fd=fs.openSync(absolute,flags);
  const before=fs.fstatSync(fd,{bigint:true});
  if(!before.isFile())throw new Error('REGULAR_NON_SYMLINK_FILE_REQUIRED');
  if(before.size===0n||before.size>BigInt(maxBytes))throw new Error('FILE_SIZE_OUT_OF_RANGE');
  const buffer=fs.readFileSync(fd);
  const after=fs.fstatSync(fd,{bigint:true});
  if(!after.isFile()||after.dev!==before.dev||after.ino!==before.ino||
   after.size!==before.size||after.mtimeNs!==before.mtimeNs||
   after.ctimeNs!==before.ctimeNs||BigInt(buffer.length)!==before.size)
   throw new Error('FILE_CHANGED_DURING_READ');
  return buffer;
 }finally{
  if(fd!==undefined)fs.closeSync(fd);
 }
}
function parseUtf8Json(buffer,label){
 let text;
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
 catch(error){throw new Error(label+'_INVALID_UTF8');}
 try{return JSON.parse(text);}
 catch(error){throw new Error(label+'_INVALID_JSON');}
}
function writeNewPrivateFile(filePath,buffer){
 const absolute=path.resolve(filePath);
 const directory=path.dirname(absolute);
 const basename=path.basename(absolute);
 const temporary=path.join(directory,'.'+basename+'.tmp-'+process.pid+'-'+crypto.randomBytes(8).toString('hex'));
 let fd,temporaryCreated=false,published=false;
 try{
  const flags=fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW;
  if(typeof fs.constants.O_NOFOLLOW!=='number')throw new Error('NOFOLLOW_NOT_SUPPORTED');
  fd=fs.openSync(temporary,flags,0o600);
  temporaryCreated=true;
  fs.writeFileSync(fd,buffer);
  fs.fsyncSync(fd);
  fs.closeSync(fd);fd=undefined;
  fs.linkSync(temporary,absolute);
  published=true;
  fs.unlinkSync(temporary);temporaryCreated=false;
  try{
   const dirFd=fs.openSync(directory,fs.constants.O_RDONLY);
   try{fs.fsyncSync(dirFd);}finally{fs.closeSync(dirFd);}
  }catch(error){}
  return {path:absolute,bytes:buffer.length};
 }catch(error){
  if(fd!==undefined){try{fs.closeSync(fd);}catch(closeError){}}
  if(temporaryCreated){try{fs.unlinkSync(temporary);}catch(cleanupError){}}
  if(published)throw new Error('OUTPUT_PUBLISHED_BUT_TEMP_CLEANUP_FAILED');
  throw error;
 }
}
function main(argv,io=process){
 let args;
 try{args=parseArgs(argv);}
 catch(error){
  io.stderr.write(JSON.stringify({status:'INVALID_ARGUMENTS',error:error.message})+'\\n');
  return 2;
 }
 if(args.help){io.stdout.write(USAGE+'\\n');return 0;}
 let snapshot,ledger;
 try{
  const snapshotBuffer=readPrivateRegularFile(args.inputPath,MAX_SNAPSHOT_BYTES);
  snapshot=parseUtf8Json(snapshotBuffer,'SNAPSHOT');
  ledger=args.ledgerPath
   ?parseUtf8Json(readPrivateRegularFile(args.ledgerPath,MAX_LEDGER_BYTES),'LEDGER')
   :createEmptyLedger();
 }catch(error){
  io.stderr.write(JSON.stringify({status:'PRIVATE_INPUT_READ_FAILED',error:error.message||error.code||'IO_ERROR'})+'\\n');
  return 2;
 }
 const result=appendSnapshot(ledger,snapshot);
 if(result.status==='INVALID_HISTORY_UPDATE'){
  io.stderr.write(JSON.stringify({status:result.status,errors:result.errors})+'\\n');
  return 1;
 }
 try{
  const output=Buffer.from(JSON.stringify(result.ledger,null,2)+'\\n','utf8');
  const written=writeNewPrivateFile(args.outputPath,output);
  io.stdout.write(JSON.stringify({
   status:result.status,counts:result.counts,observedChanges:result.observedChanges,
   outputPath:written.path,outputBytes:written.bytes,
   peerUniverseEligible:false,classificationEffectiveDatesVerified:false,tradingSignalsEnabled:false
  })+'\\n');
  return 0;
 }catch(error){
  io.stderr.write(JSON.stringify({status:'PRIVATE_OUTPUT_WRITE_FAILED',error:error.message||error.code||'IO_ERROR'})+'\\n');
  return 2;
 }
}
if(require.main===module)process.exitCode=main(process.argv.slice(2));
module.exports=Object.freeze({
 MAX_SNAPSHOT_BYTES,MAX_LEDGER_BYTES,USAGE,parseArgs,readPrivateRegularFile,
 parseUtf8Json,writeNewPrivateFile,main
});
