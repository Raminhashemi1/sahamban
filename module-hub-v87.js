'use strict';
/* v87: privacy-preserving module hub and task-first, beginner-friendly guides.
 * Pure navigation: no holdings reads, network calls, or browser storage.
 */
(()=>{
 const home=document.getElementById('sahambanHubV87');
 if(!home)return;
 const host=document.querySelector('main');
 if(!host)return;
 const specs=[
  {number:1,id:'educationSectionV128',icon:'?',name:'آموزش کامل سهمینو',desc:'راهنمای گام‌به‌گام همه بخش‌ها',guide:['این راهنما برای آشنایی کامل کاربران تازه‌کار تهیه شده است.','فصل موردنظر را باز کنید، مراحل را بخوانید و سپس از پیوند ورود به همان ماژول استفاده کنید.','مطالعه آموزش هیچ تغییری در اطلاعات دارایی‌ها یا تنظیمات شما ایجاد نمی‌کند.']},
  {number:2,id:'brokerImportSection',icon:'⇧',name:'ورود دارایی‌ها',desc:'فایل کارگزاری و بررسی',guide:['فایل خروجی کارگزاری را انتخاب کنید.','نماد، تعداد و بهای خرید را پیش از تأیید کنترل کنید.','فقط پس از بررسی، گزینه اعمال اطلاعات را بزنید. اطلاعات حساس را بارگذاری نکنید.']},
  {number:3,id:'livePortfolioSection',icon:'▦',name:'سبد من',desc:'ارزش روز، NAV و تمرکز',guide:['اگر فایل سبدتان قبلاً وارد شده است، دکمه دریافت قیمت همه نمادها را بزنید.','در نمای روزانه، ارزش کل و تاریخ بازار را بررسی کنید.','برای صندوق‌ها، NAV را با قیمت بازار و تاریخ مقایسه کنید؛ ارقام الزاماً لحظه‌ای نیستند.']},
  {number:4,id:'marketSection',icon:'◉',name:'اطلاعات بورس',desc:'جست‌وجو و تاریخچه نماد',guide:['نام نماد را جست‌وجو کنید.','شناسه ابزار درست را از نتایج انتخاب کنید.','تاریخ پاسخ را ببینید؛ اتصال به TSETMC ممکن است در برخی شبکه‌ها قطع باشد.']},
  {number:5,id:'codalEvidenceV137',icon:'▤',name:'جست‌وجوی کدال',desc:'اطلاعیه‌های رسمی و مشخصات ناشر',guide:['نماد موردنظر را وارد و جست‌وجوی دستی را اجرا کنید.','در صورت دریافت پاسخ، نماد، عنوان، تاریخ و شناسه رهگیری را بررسی کنید.','این نتیجه هنوز صورت مالی را تأیید نمی‌کند؛ اگر فایل اصل گزارش در دسترس است، آن را در ماژول «اثر انگشت گزارش کدال» بررسی کنید.']},
  {number:6,id:'codalOriginalV138',icon:'⊞',name:'اثر انگشت گزارش کدال',desc:'SHA-256 محلی فایل گزارش اصلی',guide:['ابتدا در «جست‌وجوی کدال» اطلاعیه‌ای دارای پیوند معتبر انتخاب کنید.','فایل اصل گزارش را از خود سایت کدال روی دستگاه دانلود و در این بخش انتخاب کنید.','هش فایل فقط ردگیری نسخه فایل است؛ اصالت، ارقام بنیادی و سیگنال معاملاتی تأیید نمی‌شوند.']},
  {number:7,id:'codalRowsV139',icon:'▧',name:'ردیف‌های مالی کدال',desc:'ثبت دستی ارجاع ارقام به صفحه سند؛ تأییدنشده',guide:['ابتدا اطلاعیه را جست‌وجو و فایل آن را در ماژول اثرانگشت بررسی کنید.','عدد و عنوان ردیف را عیناً از سند وارد و شماره صفحه را ثبت کنید.','داده به تحلیل یا سیگنال منتقل نمی‌شود و تا تطبیق مستقل تأییدنشده است.']},
  {number:8,id:'fundamentalAnalysisModuleV1',icon:'▤',name:'تحلیل بنیادی',desc:'پیش‌نمایش آموزشی؛ تحلیل مستقل غیرفعال',guide:['این ماژول در این نسخه صرفاً برای آموزش و آشنایی نمایش داده می‌شود؛ اجرای مستقل تحلیل هنوز فعال نیست.','فایل JSON شواهد مالی همان نماد و دوره را انتخاب کنید.','اصل PDF یا XLSX کدال را با نماد، دوره، واحد و ردیف/صفحه منبع تطبیق دهید؛ تأیید را فقط پس از بررسی اصل سند انجام دهید.','برای تحلیل روند، ۲ تا ۱۲ گزارش هم‌نماد و هم‌دوره را وارد کنید؛ داده ناقص یا فاقد سند بررسی‌شده، تأییدشده محسوب نمی‌شود.','مقایسه هم‌گروه تا تأیید منبع رسمی و زمان‌مند صنعت غیرفعال است.']},
  {number:9,id:'technicalAnalysisV50',icon:'⌁',name:'تحلیل تکنیکال',desc:'روند و شاخص‌های تاریخی',guide:['ابتدا در «سبد من» قیمت‌های جاری نمادها را دریافت کنید.','دکمه «دریافت تاریخچه تأییدشده» را اجرا کنید.','نماد را انتخاب کنید و شاخص‌ها را بخوانید؛ داده ناکافی به معنی نبود تحلیل است.']},
  {number:10,id:'candlestickAnalysisV1',icon:'▥',name:'کندل‌شناسی',desc:'پیش‌نمایش آموزشی؛ تحلیل مستقل غیرفعال',guide:['این ماژول در این نسخه صرفاً برای آموزش و آشنایی نمایش داده می‌شود؛ اجرای مستقل تحلیل هنوز فعال نیست.','فایل JSON روزانه OHLCV را برای نماد دقیق انتخاب کنید.','یکسان‌بودن مبنای قیمت، مبنای حجم و نهایی‌بودن کندل‌ها را با منبع بررسی کنید.','دکمه «تحلیل الگوهای کندلی» را اجرا و الگوها را همراه زمینه روند و حجم بخوانید.','خروجی فقط برای بازبینی آموزشی است؛ هشدار و سیگنال معاملاتی فعال نیست.']},
  {number:11,id:'historicalSectionV87',icon:'◷',name:'تاریخچه بازار',desc:'مقایسه روند قیمت',guide:['فایل CSV دارای ستون close یا «قیمت پایانی» را وارد کنید؛ اگر ستون تاریخ شمسی یا میلادی هم داشته باشد، برنامه آن را اعتبارسنجی و داده‌ها را از قدیم به جدید مرتب می‌کند.','اگر ستون تاریخ ندارید، قیمت‌ها را هر خط یک عدد و از قدیم به جدید وارد کنید.','این بخش آفلاین است و فقط فایل یا داده‌ای را تحلیل می‌کند که خودتان وارد کرده‌اید؛ مبنای خام یا تعدیل‌شده قیمت تأیید نمی‌شود.']},
  {number:12,id:'watchlistSection',icon:'◎',name:'هشدار چند نماد',desc:'پایش دستی چند سهم',guide:['نمادها و محدوده قیمت موردنظر را اضافه کنید.','داده‌های واردشده و تنظیمات هشدار را بررسی کنید.','هشدار فقط مطابق امکانات فعلی صفحه کار می‌کند؛ پایش خودکار دائمی نیست.']},
  {number:13,id:'manualAlertsSectionV87',icon:'♧',name:'هشدار قیمت',desc:'حد ضرر و هدف دستی',guide:['نماد، قیمت بررسی‌شده، حد ضرر و حد سود را وارد کنید.','«بررسی قیمت و اعلام هشدار» را بزنید.','تنظیمات صوت را در صورت نیاز آزمایش کنید؛ اعلان خودکار پس‌زمینه فعال نیست.']},
  {number:14,id:'positionSizeSectionV87',icon:'◈',name:'حجم معامله',desc:'بودجه، حد ضرر و تعداد',guide:['سرمایه و درصد ریسک مجاز را وارد کنید.','قیمت ورود، حد ضرر و سقف بودجه را مشخص کنید.','دکمه محاسبه را بزنید؛ کارمزد و لغزش قیمت در نتیجه لحاظ نشده‌اند.']},
  {number:15,id:'portfolioSection',icon:'◫',name:'ریسک سبد',desc:'سود و زیان و آزمون تنش',guide:['ابتدا فایل سبد را بررسی یا وارد کنید.','قیمت‌ها را در بخش «سبد من» دریافت و تأیید کنید.','تمرکز، سود و زیان و افت فرضی را بخوانید؛ این‌ها توصیه معامله نیستند.']},
  {number:16,id:'professionalRiskV49',icon:'◇',name:'کنترل ریسک پیشرفته',desc:'شاخص‌ها و اعتبار داده',guide:['ابتدا اطلاعات سبد را وارد کنید و قیمت‌ها را دریافت کنید.','وضعیت اعتبار و پوشش داده‌ها را بررسی کنید.','هشدارهای بازده غیرعادی و تمرکز را با احتیاط تفسیر کنید.']},
  {number:17,id:'decisionSupportV129',icon:'↗',name:'دستیار تصمیم‌گیری خرید و فروش',desc:'غربال چندشاخصی ورود، نگهداری و خروج',guide:['ابتدا قیمت‌های جاری و سپس تاریخچه تأییدشده همه نمادها را در بخش تحلیل تکنیکال دریافت کنید.','در این بخش «تحلیل همه نمادها» را بزنید؛ داده‌های قدیمی یا ناکافی عمداً کنار گذاشته می‌شوند.','امتیاز، دلایل و وضعیت هر نماد را بخوانید. نامزد ورود به معنی دستور خرید نیست و خروج نیازمند بررسی موقعیت و حد ضرر است.','برای محاسبه تعداد نظری، سرمایه و درصد ریسک خود را وارد کنید؛ حداکثر ریسک ورودی ۵ درصد است.']},
  {number:18,id:'externalScreenerV130',icon:'⌕',name:'جست‌وجوی نمادهای جدید',desc:'غربال نمادهای دلخواه خارج از سبد',guide:['نام ۱ تا ۸ نماد را با ویرگول وارد کنید.','دکمه «دریافت و بررسی نمادها» را بزنید و منتظر پاسخ منبع بازار بمانید.','نتیجه هر نماد را با تاریخ داده، دلایل و محدودیت‌ها بررسی کنید.','این نسخه کل بازار را به‌طور خودکار جست‌وجو نمی‌کند و هیچ تغییری در دارایی‌ها ایجاد نمی‌کند.']},
 ];
 const sections=[...host.querySelectorAll(':scope > section.card')];
 const calc=document.getElementById('calculate')?.closest('section');
 const manual=document.getElementById('check')?.closest('section');
 const historical=sections.find(s=>s.querySelector('h2')?.textContent?.trim()==='تحلیل تاریخچه قیمت');
 if(calc&&!calc.id)calc.id='positionSizeSectionV87';
 if(manual&&!manual.id)manual.id='manualAlertsSectionV87';
 if(historical&&!historical.id)historical.id='historicalSectionV87';
 const guides=document.getElementById('sahambanGuideV87');
 const guideTitle=document.getElementById('sahambanGuideTitleV87');
 const guideSteps=document.getElementById('sahambanGuideStepsV87');
 const guideOpen=document.getElementById('sahambanGuideOpenV87');
 const grid=document.getElementById('sahambanModulesV87');
 const homeControl=document.getElementById('sahambanHomeControlV87');
 const title=document.getElementById('sahambanActiveTitleV87');
 const inactive=sections.filter(s=>!specs.some(x=>x.id===s.id));
 for(const section of inactive)section.hidden=true;
 const linkById=new Map();
 const faDigits='۰۱۲۳۴۵۶۷۸۹';
 const faNumber=value=>String(value).padStart(2,'0').replace(/[0-9]/g,d=>faDigits[Number(d)]);
 function showGuide(spec){
  guideTitle.textContent='راهنمای ماژول '+faNumber(spec.number)+': '+spec.name;
  guideSteps.replaceChildren();
  for(const line of spec.guide){const li=document.createElement('li');li.textContent=line;guideSteps.append(li);}
  guideOpen.href='#'+spec.id;
  guideOpen.textContent='ورود به ماژول '+faNumber(spec.number)+': '+spec.name;
  guides.hidden=false;guides.scrollIntoView({block:'nearest',behavior:'smooth'});
 }
 for(const spec of specs){
  const card=document.createElement('div');card.className='sahamban-module-v87';
  const link=document.createElement('a');link.href='#'+spec.id;link.className='sahamban-module-link-v87';link.setAttribute('aria-label','ورود به '+spec.name);
  const ico=document.createElement('span');ico.className='sahamban-module-icon-v87';ico.setAttribute('aria-hidden','true');ico.textContent=spec.icon;
  const heading=document.createElement('strong');heading.textContent=spec.name;
  const small=document.createElement('small');small.textContent=spec.desc;
  const numberBadge=document.createElement('span');numberBadge.className='sahamban-module-number-v87';numberBadge.textContent='ماژول '+faNumber(spec.number);numberBadge.setAttribute('data-module-number',String(spec.number));
  link.append(ico,heading,small,numberBadge);
  const help=document.createElement('button');help.type='button';help.className='sahamban-module-help-v87';
  help.textContent='؟ آموزش';help.setAttribute('aria-label','آموزش '+spec.name);
  help.addEventListener('click',()=>showGuide(spec));
  card.setAttribute('data-module-number',String(spec.number));card.append(link,help);grid.append(card);linkById.set(spec.id,spec);
 }
 function activate(){
  const hash=decodeURIComponent(location.hash.slice(1));
  let target=document.getElementById(hash);
  let chosen=target?.closest?.('section.card')||null;
  if(chosen&&!linkById.has(chosen.id))chosen=null;
  const spec=chosen?linkById.get(chosen.id):null;
  if(chosen){
   chosen.setAttribute('data-module-number',String(spec.number));
   let panelBadge=chosen.__sahambanModuleNumberBadgeV87;
   if(!panelBadge){panelBadge=document.createElement('span');panelBadge.className='sahamban-module-number-panel-v87';panelBadge.setAttribute('role','note');chosen.prepend(panelBadge);chosen.__sahambanModuleNumberBadgeV87=panelBadge;}
   panelBadge.textContent='شماره ماژول '+faNumber(spec.number);
   const heading=chosen.querySelector('h2, h3');if(heading){if(!heading.id)heading.id='sb126ModuleHeading'+specs.indexOf(spec);heading.tabIndex=-1;chosen.setAttribute('aria-labelledby',heading.id);}}
  home.hidden=!!spec;guides.hidden=true;
  for(const section of sections)section.hidden=section!==chosen;
  homeControl.hidden=!spec;title.textContent=spec?'ماژول '+faNumber(spec.number)+': '+spec.name:'';
  if(spec){requestAnimationFrame(()=>{if(target&&target!==chosen)target.scrollIntoView({block:'start'});else chosen.scrollIntoView({block:'start'});const heading=chosen.querySelector('h2, h3');if(heading)heading.focus({preventScroll:true});});}
  else if(!hash||hash==='home')requestAnimationFrame(()=>home.scrollIntoView({block:'start'}));
 }
 window.addEventListener('hashchange',activate);
 homeControl.addEventListener('click',()=>{location.hash='home';});
 // For existing deep links into sub-panels, show parent section if it exists.
 activate();
})();
