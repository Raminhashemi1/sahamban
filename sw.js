const CACHE='sahamban-static-v150-79';const CORE=['./','./index.html','./install.html','./privacy.html','./app.js?v=152.5','./broker-import.js?v=48.7','./local-backup-v148.js?v=148.7','./persian-ui.js?v=49','./portfolio-pilot-v61.js?v=61.19','./portfolio-pilot-v51.html','./portfolio-pilot-v51.js?v=51.1','./professional-risk-v49.js?v=49.1','./portfolio-asset-allocation-v62.js?v=62.0','./portfolio-fund-nav-v63.js?v=63.1','./fund-nav-quality-v70.js?v=70.0','./fund-nav-source-audit-v71.js?v=71.2','./portfolio-liquidity-history-v65.js?v=65.0','./portfolio-trading-trend-v66.js?v=66.0','./portfolio-relative-turnover-v67.js?v=67.0','./portfolio-concentration-v68.js?v=68.0','./portfolio-top-three-stress-v69.js?v=69.0','./portfolio-status-dashboard-v73.js?v=73.0','./portfolio-quick-overview-v82.js?v=82.0','./portfolio-daily-summary-v83.js?v=83.3','./module-hub-v87.js?v=130.3','./learning-v128.js?v=130.3','./portfolio-tabs-v88.js?v=88.0','./joyful-theme-v89.css?v=89.0','./brand-theme-v90.css?v=90.0','./mobile-guidance-v91.css?v=91.0','./module-guidance-v91.js?v=91.0','./compact-dashboard-v92.js?v=92.0','./compact-dashboard-v92.css?v=92.0','./beginner-experience-v93.js?v=93.0','./beginner-experience-v93.css?v=93.0','./module-finder-v94.js?v=94.0','./module-finder-v94.css?v=94.0','./beginner-reading-v95.js?v=95.0','./beginner-reading-v95.css?v=95.0','./visual-consistency-v96.css?v=96.0','./mobile-table-v97.css?v=97.0','./holdings-view-v98.js?v=98.0','./holdings-view-v98.css?v=98.0','./holdings-cards-v99.js?v=99.2','./holdings-cards-v99.css?v=99.0','./ux-milestone-v100.js?v=100.0','./ux-milestone-v100.css?v=100.0','./update-notice-v103.js?v=103.0','./update-notice-v103.css?v=103.0','./card-search-v104.js?v=104.0','./card-search-v104.css?v=104.0','./keyboard-access-v105.js?v=105.0','./keyboard-access-v105.css?v=105.0','./portfolio-insights-scroll-v115.js?v=115.0','./portfolio-insights-scroll-v115.css?v=115.0','./portfolio-price-empty-v116.js?v=116.0','./portfolio-price-empty-v116.css?v=116.0','./portfolio-diagnostic-v74.js?v=74.4','./market-date-quality-v78.js?v=78.0','./technical-indicators-v50.js?v=50.3','./codal-source-rows-v139.js?v=139.7','./codal-original-intake-v138.js?v=138.5','./codal-pdf-preview-v155.js?v=155.0','./codal-pdf-ocr-v156.js?v=156.2','./codal-audit-findings-v157.js?v=157.1','./codal-audit-review-v159.js?v=159.0','./codal-audit-recheck-v140.js?v=140.4','./codal-xlsx-preview-v141.js?v=141.3','./codal-xlsx-match-v142.js?v=142.1','./codal-disclosure-v137.js?v=163.1','./fundamental-evidence.js?v=150.6','./capital-adjustments.js?v=150.2','./fundamental-decision-gate-v150.js?v=150.5','./fundamental-audit-findings-gate-v159.js?v=159.0','./decision-support-v129.js?v=129.14','./price-basis-attestation-v1.js?v=1.1','./decision-support-ui-v129.js?v=129.28','./module-3-codal-event-search-v165.js?v=165.4','./decision-support-tsetmc-live-v163.js?v=163.7','./external-screener-v130.js?v=133.2','./external-screener-ui-v130.js?v=130.1','./signal-audit-v131.js?v=132.1','./temporal-holdout-v134.js?v=134.6','./market-sample-v131.js?v=134.1','./candidate-ranking-v133.js?v=133.1','./market-sample-ui-v131.js?v=134.4','./technical-analysis-v50.js?v=50.23'];const OPTIONAL=['./alert-voice.mp3?v=2','./icon.svg','./icon-192.png','./icon-512.png','./icon-180.png','./manifest.webmanifest'];const TRUST_REGISTRY_PATH=new URL('./config/price-basis-trust-anchors.v1.json',self.location.href).pathname;self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(async c=>{await c.addAll(CORE);await Promise.allSettled(OPTIONAL.map(asset=>c.add(asset)));}).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sahamban-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 const request=e.request;
 const requestUrl=new URL(request.url);
 if(requestUrl.pathname===TRUST_REGISTRY_PATH){
  e.respondWith(fetch(request).then(response=>{
   if(!response||!response.ok||response.type==='opaque'||response.redirected===true)
    return new Response('',{status:503,headers:{'Cache-Control':'no-store'}});
   return response;
  }).catch(()=>new Response('',{status:503,headers:{'Cache-Control':'no-store'}})));
  return;
 }
 const isNavigation=request.mode==='navigate';
 e.respondWith((async()=>{
  try{
   const response=await fetch(request);
   if(response&&response.ok&&response.type!=='opaque'){
    const copy=response.clone();
    caches.open(CACHE).then(cache=>cache.put(request,copy)).catch(()=>{});
   }
   return response;
  }catch(error){
   const cached=await caches.match(request);
   if(cached)return cached;
   if(isNavigation){
    const shell=await caches.match('./index.html');
    if(shell)return shell;
   }
   throw error;
  }
 })());
});