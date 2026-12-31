import {posts,translations} from '../../data.js';
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
// The feed of the Chinese originals stays as it is; readers of both get two entries with their own guid.
export function GET({site}){
 const items=posts.filter(p=>translations.has(p.slug)).map(({slug})=>{
  const {title,description,date}=translations.get(slug),url=new URL('/en/blog/'+slug+'/',site);
  return `<item><title>${escape(title)}</title><link>${url}</link><guid>${url}</guid><description>${escape(description)}</description><pubDate>${new Date(date).toUTCString()}</pubDate></item>`;
 });
 return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Forsakesoul in English</title><link>${new URL('/en/',site)}</link><description>Independent software and developer notes</description><language>en</language>${items.join('')}</channel></rss>`,{headers:{'Content-Type':'application/rss+xml'}});
}
