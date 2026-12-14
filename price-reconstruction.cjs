'use strict';
function reconstruct(raw, events) {
 if (!Array.isArray(raw)||!Array.isArray(events)) throw Error('Invalid input');
 for(const e of events) if(!Number.isFinite(e.factor)||e.factor<=0||!/^\d{8}$/.test(e.date)) throw Error('Invalid event');
 return raw.map(r=>{if(!Number.isFinite(r.close)||r.close<=0||!/^\d{8}$/.test(r.date)) throw Error('Invalid price'); const close=events.filter(e=>e.date>r.date).reduce((p,e)=>p*e.factor,r.close); if(!Number.isFinite(close)||close<=0) throw Error('Invalid result'); return {...r,close};});
}
module.exports={reconstruct};
