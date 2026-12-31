import {products} from './products.js';
export const releases=products.flatMap(p=>p.updates.map(r=>({
  ...r,p,id:p.slug+'-'+encodeURIComponent(r.version),
  summary:(r.title&&r.title!==r.version?r.title:r.notes.split('\n')[0]||r.version).slice(0,100)
}))).sort((a,b)=>b.day.localeCompare(a.day));
