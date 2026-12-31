import {fingerprint,pair} from './english.js';
const sources = import.meta.glob("./posts/*.md", {eager:true,query:"?raw",import:"default"});
export const posts = Object.entries(import.meta.glob("./posts/*.md",{eager:true}))
  .filter(([,p])=>p.frontmatter.published===true)
  .map(([file,{frontmatter,Content,getHeadings}])=>({
    ...frontmatter,Content,getHeadings,fingerprint:fingerprint(frontmatter,sources[file]),
    minutes:Math.max(1,Math.ceil((sources[file].split('---').slice(2).join('').match(/[\p{Script=Han}]|[a-zA-Z0-9]+/gu)||[]).length/320)),
    text:sources[file].replace(/^---[\s\S]*?\n---\r?\n/,"").replace(/\s+/g," ")
  }))
  .sort((a,b)=>b.date.localeCompare(a.date));

// English versions by the slug of the Chinese post. A missing, broken or outdated one never holds up a Chinese post.
const drafts=import.meta.glob("./posts-en/*.md",{eager:true,query:"?raw",import:"default"});
export const translations=new Map();
for(const [file,{frontmatter:m,Content,getHeadings}] of Object.entries(import.meta.glob("./posts-en/*.md",{eager:true}))){
  if(m.published!==true)continue;
  const post=posts.find(p=>p.slug===m.slug);
  if(!post||translations.has(m.slug)||!['title','tag','description'].every(k=>typeof m[k]==='string'&&m[k].trim())){
    console.warn('English version left out: '+file);
    continue;
  }
  const sections=pair(post.getHeadings(),getHeadings(),m.sections);
  const outdated=m.source!==post.fingerprint;
  if(outdated||sections.length!==getHeadings().filter(h=>h.depth===2||h.depth===3).length)console.warn('English version needs another look: '+file+' (the Chinese text is now '+post.fingerprint+')');
  translations.set(m.slug,{
    slug:m.slug,title:m.title,tag:m.tag,description:m.description,date:post.date,updated:post.updated,cover:post.cover,
    Content,getHeadings,sections,outdated,
    minutes:Math.max(1,Math.ceil((drafts[file].split('---').slice(2).join('').match(/[a-zA-Z0-9]+/g)||[]).length/200))
  });
}
