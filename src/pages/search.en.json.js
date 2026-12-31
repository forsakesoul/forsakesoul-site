import {products} from '../products.js';
import {posts,translations} from '../data.js';
import {cards,copy} from '../english.js';
import {english} from '../product-en.js';
import {plain} from '../manual.js';
const sources=Object.values(import.meta.glob('../posts-en/*.md',{eager:true}));
// The columns of search.json, for pages in English only.
export function GET(){
 const rows=[['Developer notes','/en/blog/','Blog All articles in English','Page','']];
 for(const p of products)rows.push([p.name,'/en/'+p.slug+'/',[...copy[p.slug],cards[p.slug][1],english[p.slug].heading,...english[p.slug].steps.flat(),...(english[p.slug].preview??[]).slice(0,2),p.version&&'Download '+p.version,...(p.skills??[]).map(s=>s.name+': '+s.en.description)].filter(Boolean).join(' '),'Tool',p.name]);
 for(const {slug} of posts){
  const post=translations.get(slug);
  if(!post)continue;
  rows.push([post.title,'/en/blog/'+slug+'/',post.tag+' '+plain(sources.find(m=>m.Content===post.Content).rawContent()),'Article',products.find(p=>p.article===slug)?.name??'']);
 }
 return Response.json(rows);
}
