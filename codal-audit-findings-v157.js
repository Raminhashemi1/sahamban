'use strict';
/* v157.2: source-linked auditor findings suggest current/non-current borrowing and lease evidence rows. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root?.document)root.SahambanCodalAuditFindingsV157=api;
})(typeof globalThis!=='undefined'?globalThis:null,function(){
 const RULES=[
  {
   id:'TAX_CONTINGENCY',title:'اختلاف و بدهی مالیاتی',
   match:/سازمان امور مالیاتی|بدهی مالیاتی|مازاد مورد مطالبه/,
   channels:['tax_expense','tax_liabilities','cash_flow','equity'],
   gap:'مبلغ مطالبه، دوره مالیاتی، ذخیره شناسایی‌شده، وضعیت اعتراض و احتمال پرداخت',
   candidateMetrics:['net_income','total_liabilities','equity','operating_cash_flow'],
   priority:'HIGH'
  },
  {
   id:'FINANCIAL_STATEMENT_PRESENTATION',title:'نقص ارائه و افشای صورت‌های مالی',
   match:/الزامات استانداردهای حسابداری|نحوه ارائه و افشا|افشای منافع|رعایت نگردیده/,
   channels:['financial_statement_presentation','consolidation_scope','comparability'],
   gap:'ماهیت مغایرت، صورت‌های مالی متأثر، آثار عددی و اصلاحات لازم',
   candidateMetrics:['revenue','net_income','net_income_attributable_to_parent','total_assets','total_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','equity'],
   priority:'MEDIUM'
  },
  {
   id:'INVESTMENT_EVIDENCE_LIMITATION',title:'محدودیت شواهد سرمایه‌گذاری و شرکت‌های وابسته',
   match:/بانک تعاون اسلامی عراق|شرکت های وابسته|شواهد حسابرسی کافی و مناسب/,
   channels:['investments','impairment','equity_method','consolidation_scope'],
   gap:'ارزش دفتری سرمایه‌گذاری، سهم شرکت، اطلاعات مالی وابسته، مبنای ارزش‌گذاری و شواهد کاهش ارزش',
   candidateMetrics:['total_assets','equity','net_income','net_income_attributable_to_parent'],
   priority:'HIGH'
  },
  {
   id:'NATIONAL_DEVELOPMENT_FUND_RECONCILIATION',title:'نقص تطبیق و تأییدیه حساب‌های صندوق توسعه ملی و بانک‌ها',
   match:/صندوق توسعه ملی|تاییدیه واحد حقوقی|صورت تطبیق حساب های فی مابین/,
   channels:['receivables_payables','related_party_balances','assets','liabilities','working_capital'],
   gap:'مانده سپرده‌ها و تسهیلات صندوق توسعه ملی، بدهی بانک‌ها و مؤسسات اعتباری غیربانکی، اختلاف تطبیق، تأییدیه واحد حقوقی و آثار تعدیلات',
   candidateMetrics:['total_assets','total_liabilities','current_borrowings','non_current_borrowings','current_lease_liabilities','non_current_lease_liabilities','equity','operating_cash_flow'],
   priority:'HIGH'
  },
  {
   id:'FOREIGN_BROKER_RECEIVABLES',title:'محدودیت شواهد مانده‌های ارزی کارگزاران و بانک‌های خارجی',
   match:/کارگزاران خارجی|دریافتنی ها از کارگزاران خارجی|سپرده های دیداری نزد سایر بانک ها/,
   channels:['other_receivables','cash_and_cash_equivalents','foreign_currency_exposure','fx_translation','recoverability','impairment'],
   gap:'ریز مانده هر کارگزار و بانک خارجی، مبلغ و ارز، ماهیت و قدمت مانده، قرارداد، تأییدیه، صورت‌تطبیق و شواهد تسویه و قابلیت وصول',
   candidateMetrics:['total_assets','operating_cash_flow'],
   priority:'HIGH'
  }
 ];
 function normalize(value){
  return String(value??'').normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
   .replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[\u200c\u200e\u200f\ufeff]/g,' ')
   .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632))
   .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))
   .replace(/[ \t\r\n]+/g,' ').trim();
 }
 function splitSegments(value,page=null,source='UNKNOWN',confidence=null){
  return String(value??'').split(/\r?\n+|(?<=[.!؟؛])\s+/u).map(text=>text.trim())
   .filter(Boolean).map(text=>({text,page,source,confidence}));
 }
 function explicitParagraphReference(text){
  const n=normalize(text);
  const labelled=n.match(/^(?:بند|پاراگراف)\s*(\d{1,3})\b/);
  if(labelled)return Number(labelled[1]);
  // Auditor paragraphs in scanned reports commonly begin with "۳ -" rather than "بند ۳".
  const numbered=n.match(/^(\d{1,2})\s*[-–—)]\s*(?=\S|$)/);
  return numbered?Number(numbered[1]):null;
 }
 function sourceSegments({text='',pageTexts=[]}={}){
  const raw=Array.isArray(pageTexts)&&pageTexts.length
   ?pageTexts.flatMap(item=>splitSegments(item?.text,item?.page??null,item?.source??'UNKNOWN',
     Number.isFinite(item?.confidence)?item.confidence:null))
   :splitSegments(text,null,'UNSPECIFIED',null);
  let section='OUTSIDE',activeBasisParagraph=null,activeConclusionParagraph=null,lastPage=null;
  return raw.map(item=>{
   if(Number.isInteger(item.page)){
    if(Number.isInteger(lastPage)&&item.page>lastPage+1){activeBasisParagraph=null;activeConclusionParagraph=null;}
    lastPage=item.page;
   }
   const n=normalize(item.text);
   const basisHeading='مبانی نتیجه گیری مشروط';
   const conclusionHeading='نتیجه گیری مشروط';
   if(n.startsWith(basisHeading)){
    section='BASIS';activeBasisParagraph=null;activeConclusionParagraph=null;
    activeBasisParagraph=explicitParagraphReference(n.slice(basisHeading.length).trim());
    return {...item,section,paragraphReference:activeBasisParagraph};
   }
   if(n.startsWith(conclusionHeading)){
    section='CONCLUSION';activeBasisParagraph=null;activeConclusionParagraph=null;
    activeConclusionParagraph=explicitParagraphReference(n.slice(conclusionHeading.length).trim());
    return {...item,section,paragraphReference:activeConclusionParagraph};
   }
   if(n.startsWith('سایر اطلاعات')||n.startsWith('سایر الزامات گزارشگری')){
    section='OTHER';activeBasisParagraph=null;activeConclusionParagraph=null;
    return {...item,section,paragraphReference:null};
   }
   const explicit=explicitParagraphReference(item.text);
   if(section==='BASIS'){
    if(explicit!==null)activeBasisParagraph=explicit;
    return {...item,section,paragraphReference:activeBasisParagraph};
   }
   if(section==='CONCLUSION'){
    if(explicit!==null)activeConclusionParagraph=explicit;
    return {...item,section,paragraphReference:activeConclusionParagraph};
   }
   const labelled=/^(?:بند|پاراگراف)\s*\d{1,3}\b/.test(n);
   return {...item,section,paragraphReference:section==='OUTSIDE'&&labelled?explicit:null};
  });
 }
 function extractAmounts(text){
  const normalized=normalize(text),rx=/(\d[\d,٬]*(?:\.\d+)?)\s*(هزار|میلیون|میلیارد)?\s*(ریال|تومان)(?=$|[\s،؛,.!?؟])/g;
  const found=[];let match;
  while((match=rx.exec(normalized))!==null){
   const value=Number(match[1].replace(/[,٬]/g,''));
   found.push({
    raw:match[0],value:Number.isFinite(value)?value:null,
    scale:match[2]||'UNIT',currency:match[3],
    normalizedValue:null,normalizationStatus:'NOT_NORMALIZED'
   });
  }
  return found;
 }
 function conclusionReferences(segments){
  const start=segments.findIndex(x=>normalize(x.text).startsWith('نتیجه گیری مشروط'));
  if(start<0)return {detected:false,sourcePage:null,explicitParagraphs:[],possibleAdjustmentRange:null,mappingToFindings:'NOT_ESTABLISHED'};
  // PDF extraction often separates the heading from the conclusion paragraph.
  // Read the following extracted segments as part of the same conclusion block.
  const block=segments.slice(start,Math.min(start+7,segments.length));
  const n=normalize(block.map(x=>x.text).join(' '));
  const sourcePage=block.slice(1).find(x=>Number.isInteger(x.page))?.page??segments[start].page??null;
  const m=n.match(/بندهای?\s*(\d{1,3})\s*(?:و|،)\s*(\d{1,3}).*?بندهای?\s*(\d{1,3})\s*(?:الی|تا|-)\s*(\d{1,3})/);
  if(!m)return {detected:true,sourcePage,explicitParagraphs:[],possibleAdjustmentRange:null,mappingToFindings:'NOT_ESTABLISHED'};
  return {
   detected:true,sourcePage,
   explicitParagraphs:[Number(m[1]),Number(m[2])],
   possibleAdjustmentRange:[Number(m[3]),Number(m[4])],
   mappingToFindings:'NOT_ESTABLISHED'
  };
 }
 function collectParagraphs(segments,section){
  const collected=new Map();
  for(const item of segments){
   if(item.section!==section||!Number.isInteger(item.paragraphReference))continue;
   const number=item.paragraphReference;
   if(!collected.has(number))collected.set(number,{number,sourcePages:[],excerpts:[],charCount:0,excerptTruncated:false});
   const entry=collected.get(number);
   if(Number.isInteger(item.page)&&item.page>0&&!entry.sourcePages.includes(item.page))entry.sourcePages.push(item.page);
   const text=String(item.text||''),remaining=Math.max(0,4000-entry.charCount);
   if(remaining){entry.excerpts.push(text.slice(0,remaining));entry.charCount+=Math.min(text.length,remaining);}
   if(text.length>remaining)entry.excerptTruncated=true;
  }
  return [...collected.values()].sort((a,b)=>a.number-b.number).map(x=>({
   number:x.number,sourcePages:x.sourcePages.sort((a,b)=>a-b),excerpt:x.excerpts.join(' ').slice(0,4000),
   excerptTruncated:x.excerptTruncated
  }));
 }
 function analyze({text='',pageTexts=[],pageCount=null,auditReport=null}={}){
  const segments=sourceSegments({text,pageTexts});
  const normalizedSegments=segments.map(x=>({...x,normalized:normalize(x.text)}));
  const basisSectionDetected=normalizedSegments.some(x=>x.section==='BASIS');
  const evidenceSegments=basisSectionDetected?normalizedSegments.filter(x=>x.section==='BASIS'):normalizedSegments;
  const basisParagraphs=collectParagraphs(normalizedSegments,'BASIS');
  const conclusionParagraphs=collectParagraphs(normalizedSegments,'CONCLUSION');
  const findings=[];
  for(const rule of RULES){
   const matches=evidenceSegments.filter(x=>rule.match.test(x.normalized));
   if(!matches.length)continue;
   const evidence=matches.slice(0,12).map(x=>{
    const paragraphReference=Number.isInteger(x.paragraphReference)?x.paragraphReference:
     (x.section==='OUTSIDE'?explicitParagraphReference(x.text):null);
    const paragraph=basisParagraphs.find(item=>item.number===paragraphReference)||null;
    return {
     sourcePage:Number.isInteger(x.page)&&x.page>0?x.page:null,
     source:x.source,
     ocrConfidence:x.confidence,
     excerpt:x.text.slice(0,700),
     paragraphReference,
     paragraphSourcePages:paragraph?.sourcePages||[],
     paragraphExcerpt:paragraph?.excerpt||null,
     paragraphExcerptTruncated:paragraph?.excerptTruncated===true
    };
   });
   const refs=[...new Set(evidence.map(x=>x.paragraphReference).filter(Number.isInteger))];
   const amounts=[...new Map(matches.flatMap(x=>extractAmounts(x.text)).map(x=>[x.raw,x])).values()];
   findings.push({
    id:rule.id,title:rule.title,
    status:'TEXT_MATCHED_UNVERIFIED',
    evidence,
    paragraphReferences:refs,
    paragraphReferenceStatus:refs.length?'EXPLICIT_IN_EXTRACT':'NOT_PRESENT_IN_EXTRACT',
    disclosedAmounts:amounts,
    amountStatus:amounts.length?'EXPLICIT_AMOUNT_FOUND_NOT_VERIFIED':'NOT_STATED_IN_EXTRACT',
    potentialFinancialChannels:rule.channels,
    financialImpact:'NOT_QUANTIFIABLE_FROM_EXTRACT',
    materiality:'NOT_ASSESSED',
    triagePriority:rule.priority,
    priorityMeaning:'برای اولویت بازبینی است و به معنی بااهمیت بودن حسابداری یا مبلغ اثر نیست.',
    evidenceGap:rule.gap,
    candidateMetrics:rule.candidateMetrics.slice(),
    resolvedStatus:'NOT_ESTABLISHED_FROM_EXTRACT'
   });
  }
  const refs=conclusionReferences(normalizedSegments);
  if(refs.detected){
   const citedParagraphs=[...new Set([
    ...refs.explicitParagraphs,
    ...(refs.possibleAdjustmentRange?Array.from(
     {length:refs.possibleAdjustmentRange[1]-refs.possibleAdjustmentRange[0]+1},
     (_,i)=>refs.possibleAdjustmentRange[0]+i):[])
   ])];
   refs.findingMapping=citedParagraphs.map(number=>({
    paragraph:number,
    findingIds:findings.filter(item=>item.paragraphReferences.includes(number)).map(item=>item.id)
   }));
   const mapped=refs.findingMapping.filter(item=>item.findingIds.length>0).length;
   const paragraphMappingBlocked=!auditReport||auditReport.confidenceGate!=='PASS'||auditReport.ocrCoverageComplete!==true;
   refs.mappingToFindings=paragraphMappingBlocked?'BLOCKED_BY_OCR_CONFIDENCE_OR_COVERAGE':
    citedParagraphs.length&&mapped===citedParagraphs.length
     ?'EXPLICIT_NUMBERED_PARAGRAPH_CONTEXT_MATCH'
     :mapped?'PARTIAL_NUMBERED_PARAGRAPH_CONTEXT_MATCH':'NOT_ESTABLISHED';
  }
  const pageSet=new Set(segments.map(x=>x.page).filter(Number.isInteger));
  // A matching count is not proof of coverage: require the exact page set 1..pageCount.
  const completePageCoverage=Number.isSafeInteger(pageCount)&&pageCount>0&&pageSet.size===pageCount&&
   [...pageSet].every(page=>page>=1&&page<=pageCount);
  const coverage=Number.isSafeInteger(pageCount)&&pageCount>0
   ?(completePageCoverage?'ALL_PAGES_HAVE_EXTRACTED_TEXT':'PARTIAL_OR_UNCONFIRMED')
   :'PAGE_COVERAGE_NOT_PROVIDED';
  const reportType=auditReport?.reportType??'UNDETERMINED';
  const conclusion=auditReport?.conclusion??'UNDETERMINED';
  const ocrGate=auditReport?.confidenceGate??'NOT_PROVIDED';
  const partial=auditReport?.ocrCoverageComplete===false;
  const status=findings.length?'STRUCTURED_FINDINGS_UNVERIFIED':'NO_STRUCTURED_FINDINGS';
  let entryGateEffect='NO_GATE_DECISION';
  if(reportType==='LIMITED_REVIEW')entryGateEffect='BLOCKED_BY_LIMITED_REVIEW';
  else if(conclusion==='QUALIFIED')entryGateEffect='BLOCKED_BY_QUALIFIED_CONCLUSION';
  else if(reportType==='AUDIT_REPORT_CANDIDATE')entryGateEffect='MANUAL_ASSURANCE_REVIEW_REQUIRED';
  return {
   schema:'sahamban.codal.audit-findings.v157',
   status,reportType,assuranceConclusion:conclusion,
   fullAuditOpinionExpressed:auditReport?.auditOpinionExpressed??null,
   metadataConflict:auditReport?.metadataConflict===true,
   pageCount:Number.isSafeInteger(pageCount)&&pageCount>0?pageCount:null,
   basisSectionDetected,basisParagraphs,conclusionParagraphs,
   findingCount:findings.length,findings,
   conclusionReferences:refs,
   textCoverage:partial?'PARTIAL_OCR_COVERAGE':coverage,
   ocrConfidenceGate:ocrGate,
   originVerified:false,figuresVerified:false,materialityAssessed:false,
   entryGateEffect,manualReviewRequired:true,tradingSignalsEnabled:false,
   limitations:[
    'این خروجی فقط متن استخراج‌شده را ساختاربندی می‌کند و اصالت مستقیم کدال را تأیید نمی‌کند.',
    'شماره بند فقط از سرعنوان شماره‌دار در بخش مبانی و امتداد متن تا سرعنوان بعدی به دست می‌آید؛ پیوند صفحه‌ای و شماره‌گذاری باید با اصل سند بازبینی شود.',
    'مبلغ، اهمیت و اثر واقعی بر سود، دارایی، بدهی یا جریان نقد فقط با تطبیق اصل گزارش و صورت‌های مالی قابل تعیین است.',
    'نبود یک یافته در خروجی به معنی نبود آن در گزارش کامل نیست؛ پوشش صفحات و کیفیت OCR باید بررسی شود.'
   ]
  };
 }
 return Object.freeze({RULES,normalize,splitSegments,extractAmounts,conclusionReferences,analyze});
});
