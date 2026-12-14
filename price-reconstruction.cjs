'use strict';
function validDate(s) {
 if(typeof s!=='string'||!/^\d{8}$/.test(s)) return false;
 const d=new Date(s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8)+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10).replaceAll('-','')===s;
}
function reconstruct(raw, events) {
 if (!Array.isArray(raw)||!Array.isArray(events)) throw Error('Invalid input');
 const seen=new Set();
 for(const e of events) {
  if(!e||!Number.isFinite(e.factor)||e.factor<=0||!validDate(e.date)||seen.has(e.date)) throw Error('Invalid or duplicate event');
  seen.add(e.date);
 }
 return raw.map((r,i)=>{if(!r||!Number.isFinite(r.close)||r.close<=0||!validDate(r.date)||(i&&r.date<=raw[i-1].date)) throw Error('Invalid price or chronology'); const close=events.filter(e=>e.date>r.date).reduce((p,e)=>p*e.factor,r.close); if(!Number.isFinite(close)||close<=0) throw Error('Invalid result'); return {...r,close};});
}
module.exports={reconstruct};
