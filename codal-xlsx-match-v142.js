'use strict';
/* v142.6: require unique cell references and exact decimal round-trip for local unverified matches. */
(function(root,factory){
 const parser=typeof module==='object'&&module.exports?require('./codal-xlsx-preview-v141.js'):root?.SahambanCodalXlsxV141;
 const api=factory(parser);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root?.document){root.SahambanCodalXlsxMatchV142=api;api.mount(root);}
})(typeof globalThis!=='undefined'?globalThis:null,function(parser){
 const fail=reason=>({status:'LOCAL_CELL_MATCH_UNVERIFIED_FAILED',reason,financialEvidence:'INSUFFICIENT_EVIDENCE',originVerified:false,figuresVerified:false,tradingSignalsEnabled:false});
 const digits=s=>String(s??'').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
 const norm=s=>parser.normalize(s);
 const safeDecimal=value=>{
  const n=Number(value),places=value.includes('.')?value.length-value.indexOf('.')-1:0;
  return Number.isFinite(n)&&Number.isSafeInteger(Math.trunc(n))&&n.toFixed(places)===value?n:null;
 };
 function compare(preview,claim){
  if(preview?.status!=='LOCAL_XLSX_CONTENT_PREVIEW_UNVERIFIED'||!Array.isArray(preview.sheets))
   return fail('NO_EXTRACTED_XLSX');
  const sheetRaw=digits(claim?.sheetIndex).trim(),sheet=Number(sheetRaw),labelRef=String(claim?.labelCell||'').trim().toUpperCase(),
   valueRef=String(claim?.valueCell||'').trim().toUpperCase();
  if(!/^[1-9][0-9]*$/.test(sheetRaw)||!Number.isSafeInteger(sheet)||sheet<1||sheet>preview.sheets.length||
   !/^[A-Z]{1,3}[1-9][0-9]{0,6}$/.test(labelRef)||!/^[A-Z]{1,3}[1-9][0-9]{0,6}$/.test(valueRef)||
   labelRef===valueRef)return fail('INVALID_CELL_REFERENCE');
  if(Number(labelRef.match(/[0-9]+$/)[0])!==Number(valueRef.match(/[0-9]+$/)[0]))
   return fail('LABEL_VALUE_ROW_MISMATCH');
  const cells=preview.sheets[sheet-1]?.cells;
  if(!Array.isArray(cells)||cells.some(x=>!x||typeof x.cell!=='string'||typeof x.text!=='string'||!/^[A-Z]{1,3}[1-9][0-9]{0,6}$/.test(x.cell)))
   return fail('INVALID_WORKSHEET_CELLS');
  const seen=new Set();
  for(const cell of cells){
   if(seen.has(cell.cell))return fail('DUPLICATE_WORKSHEET_CELL_REFERENCE');
   seen.add(cell.cell);
  }
  const label=cells.find(x=>x.cell===labelRef),value=cells.find(x=>x.cell===valueRef);
  if(!label||!value)return fail('CELL_MISSING_OR_PREVIEW_LIMIT');
  if(label.formula===true||value.formula===true)return fail('FORMULA_CACHED_VALUE_NOT_RECALCULATED');
  const target=String(claim?.expectedLabel||'').trim();
  if(!target||target.length>160||String(label.text??'').length>160||!norm(label.text)||norm(label.text)!==norm(target))return fail('LABEL_MISMATCH');
  const amount=digits(claim?.expectedAmount).trim(),source=digits(value.text).trim();
  const numeric=/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,3})?$/;
  const amountNumber=numeric.test(amount)?safeDecimal(amount):null,
   sourceNumber=numeric.test(source)?safeDecimal(source):null;
  if(amountNumber===null||sourceNumber===null||amountNumber!==sourceNumber)
   return fail('AMOUNT_MISMATCH_OR_UNSUPPORTED_NUMBER_FORMAT');
  return {status:'LOCAL_XLSX_CELL_MATCH_UNVERIFIED',sheet:preview.sheets[sheet-1].name,sheetIndex:sheet,
   labelText:label.text,labelCell:labelRef,valueCell:valueRef,rawAmount:source,
   originVerified:false,figuresVerified:false,tradingSignalsEnabled:false,financialEvidence:'INSUFFICIENT_EVIDENCE'};
 }
 function mount(win){
  const doc=win.document;
  const source=doc.getElementById('codalXlsxFileV141'),button=doc.getElementById('codalXlsxCompareV142'),
   transfer=doc.getElementById('codalXlsxTransferV142'),status=doc.getElementById('codalXlsxCompareStatusV142');
  const inp=name=>doc.getElementById('codalXlsx'+name+'V142');
  const sheet=inp('Sheet'),labelCell=inp('LabelCell'),valueCell=inp('ValueCell'),
   expectedLabel=inp('ExpectedLabel'),expectedAmount=inp('ExpectedAmount');
  if(!source||!button||!transfer||!status||!sheet||!labelCell||!valueCell||!expectedLabel||!expectedAmount)return;
  let seq=0,pending=null;
  const selectedFile=()=>win.SahambanCodalIntakeV138?.getSelectedFile?.()||source.files?.[0]||null;
  const invalidate=message=>{seq++;pending=null;button.disabled=false;transfer.disabled=true;status.textContent=message||'فایل یا اطلاعات تطبیق تغییر کرد؛ نتیجه قبلی باطل است.';};
  source.addEventListener('change',()=>invalidate('فایل تغییر کرد؛ هر مقایسه قبلی باطل است.'));
  doc.getElementById('codalOriginalFileV138')?.addEventListener('change',()=>invalidate('فایل اصلی تغییر کرد؛ اثرانگشت و هر تطبیق قبلی باطل است.'));
  for(const field of [sheet,labelCell,valueCell,expectedLabel,expectedAmount])
   field.addEventListener('input',()=>invalidate('اطلاعات تطبیق تغییر کرد؛ برای انتقال باید دوباره مقایسه کنید.'));
  transfer.disabled=true;
  button.addEventListener('click',async()=>{
   const stamp=++seq;pending=null;transfer.disabled=true;
   button.disabled=true;status.textContent='در حال استخراج و مقایسه دقیق سلول‌های فایل روی همین دستگاه.';
   try{
    const preview=await parser.extract(selectedFile());
    if(stamp!==seq)return;
    const r=compare(preview,{sheetIndex:sheet.value,labelCell:labelCell.value,valueCell:valueCell.value,
      expectedLabel:expectedLabel.value,expectedAmount:expectedAmount.value});
    if(r.status==='LOCAL_XLSX_CELL_MATCH_UNVERIFIED'){
     pending={sheet:r.sheet,sheetIndex:r.sheetIndex,labelText:r.labelText,labelCell:r.labelCell,valueCell:r.valueCell,rawAmount:r.rawAmount};
     const add=doc.getElementById('codalRowsAddV139');
     transfer.disabled=!add||add.disabled;
     status.textContent='عنوان و مقدار خام سلول‌ها تطبیق دارند؛ اما اصالت کدال، دوره، واحد و درستی گزارش تأیید نشده‌اند.'+
      (transfer.disabled?' برای انتقال، ابتدا همین فایل را در بخش اصل فایل اثرانگشت‌گذاری کنید.':' اکنون می‌توانید با اقدام جداگانه، فقط عنوان و مبلغ خام را به پیش‌نویس دستی منتقل کنید.');
    }else{
     pending=null;transfer.disabled=true;
     status.textContent='تطبیق ناموفق: '+r.reason+'. هیچ عددی برای سیگنال یا محاسبه بنیادی پذیرفته نشد.';
    }
   }catch(e){if(stamp===seq)status.textContent='فایل XLSX قابل بررسی نبود: '+String(e?.message||'UNKNOWN')+'. هیچ داده‌ای تأیید نشد.';}
   finally{if(stamp===seq)button.disabled=false;}
  });
  transfer.addEventListener('click',()=>{
   const add=doc.getElementById('codalRowsAddV139'),amount=doc.getElementById('codalRowsAmountV139'),
    label=doc.getElementById('codalRowsLabelV139'),page=doc.getElementById('codalRowsPageV139'),sheetIndex=doc.getElementById('codalRowsSheetIndexV139'),
    sheetName=doc.getElementById('codalRowsSheetNameV139'),sourceLabelCell=doc.getElementById('codalRowsLabelCellV139'),
    sourceValueCell=doc.getElementById('codalRowsValueCellV139');
   if(!pending||!add||add.disabled||!amount||!label||!page||!sheetIndex||!sheetName||!sourceLabelCell||!sourceValueCell){
    transfer.disabled=true;status.textContent='انتقال ممکن نیست: ابتدا همان فایل را اثرانگشت‌گذاری کنید و تطبیق را دوباره اجرا کنید.';return;
   }
   amount.value=pending.rawAmount;label.value=pending.labelText;page.value='';sheetIndex.value=String(pending.sheetIndex);sheetName.value=pending.sheet;
   sourceLabelCell.value=pending.labelCell;sourceValueCell.value=pending.valueCell;
   status.textContent='عنوان، مبلغ خام و محل دقیق کاربرگ/سلول به فرم پیش‌نویس منتقل شدند. قلم مالی، دوره، واحد، مبنای صورت مالی و نوع گزارش را جداگانه کنترل و تکمیل کنید؛ سپس خودتان «افزودن ردیف» را بزنید. هیچ ردیفی خودکار ثبت و هیچ عددی تأیید نشد.';
   pending=null;transfer.disabled=true;
  });
 }
 return {compare,mount};
});
