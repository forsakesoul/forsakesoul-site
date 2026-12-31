import {products} from '../../products.js';
import {releases} from '../../releases.js';
export function getStaticPaths(){
 return products.filter(p=>p.updates.length).map(p=>({params:{slug:p.slug},props:{p}}));
}
const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function GET({site,props:{p}}){
 const items=releases.filter(r=>r.p.slug===p.slug).map(r=>{
   const url=new URL('/changelog/#'+r.id,site).href;
   return `<item><title>${xml(r.version+' · '+r.summary)}</title><link>${url}</link><guid>${url}</guid><description>${xml(r.notes)}</description><pubDate>${new Date(r.day).toUTCString()}</pubDate></item>`;
 });
 return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${p.name}</title><link>${p.domain}</link><description>产品更新</description>${items.join('')}</channel></rss>`,{headers:{'Content-Type':'application/rss+xml'}});
}
