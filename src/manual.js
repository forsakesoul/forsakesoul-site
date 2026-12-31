import MarkdownIt from 'markdown-it';
const assets = import.meta.glob('./media/*.{jpg,png}',{eager:true,import:'default'});
const aliases = {'overview.png':'probelet.png','disguise.png':'probelet-disguise.png','route-preview.png':'routecheck.png','toolkit.jpg':'skills.jpg'};
function picture(token){
  const name=token.attrGet('src').split('/').pop();
  return assets['./media/'+(aliases[name]||name)];
}
// Readable text of a token list. Raw tags are literal text under html:false, so drop them here.
const readable = tokens => tokens.map(t=>
  t.type==='inline' ? readable(t.children)+' '
  : t.type==='text' ? t.content.replace(/<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?>/gi,'')
  : t.type==='image' ? (picture(t)?t.content:'')
  : t.type==='code_inline' ? t.content
  : t.type==='fence'||t.type==='code_block' ? t.content+' '
  : /break$/.test(t.type) ? ' ' : '').join('').replace(/\s+/g,' ');
export const plain = source => readable(new MarkdownIt({html:false}).parse(source,{})).trim();
// parts: text before the first heading (empty id), then one entry per heading of any level.
export function renderManual(p,page) {
  const md = new MarkdownIt({html:false});
  const sections=[], ids=new Set(), parts=[{id:'',title:'',text:''}];
  const base = new URL(p.repo+'/blob/main/');
  const current = new URL(page.file,base);
  const escape=md.utils.escapeHtml;
  md.renderer.rules.image=(tokens,i)=>{
    const token=tokens[i], image=picture(token);
    return image ? '<img loading="lazy" src="'+escape(image.src)+'" alt="'+escape(token.content)+'">' : '';
  };
  md.renderer.rules.link_open=(tokens,i,opts,env,self)=>{
    const token=tokens[i], href=token.attrGet('href');
    let url;
    try {url=new URL(href,current)} catch {url=base}
    let dest=url.protocol==='https:'||url.protocol==='mailto:' ? url.href : p.repo;
    if(url.href.startsWith(base.href)){
      const file=url.pathname.slice(base.pathname.length);
      const match=p.documents.find(doc=>doc.file===file);
      if(match)dest=match.url+url.hash;
    }
    if(p.download && url.href.startsWith(p.repo+'/releases'))dest=p.download;
    token.attrSet('href',dest);
    return self.renderToken(tokens,i,opts);
  };
  if(page.file.endsWith('.yaml'))return {sections,parts:[{id:'',title:'',text:page.md.replace(/\s+/g,' ').trim()}],html:'<pre><code>'+escape(page.md)+'</code></pre>'};
  const source=page.md.replace(/<img\b[^>]*src="([^"]+)"[^>]*>/gi,(tag,src)=>src.startsWith('https:')?'':'!['+(tag.match(/alt="([^"]*)"/)?.[1]||'')+']('+src+')')
    .replace(/<\/?(?:a|br|td|tr|table|summary|details|picture|source|strong|p|div|h1|h2|sup|center|b|video)\b[^>]*>/gi,' ')
    .replace(/^# /gm,'## ');
  const env={}, tokens=md.parse(source,env);
  for(let i=0;i<tokens.length;i++){
    if(tokens[i].type!=='heading_open'){
      parts.at(-1).text+=readable([tokens[i]]);
      continue;
    }
    const heading=tokens[i+1], title=heading.content.replace(/[*`]/g,'');
    const stem=title.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replaceAll(' ','-')||'part';
    let id=stem,n=0;
    while(ids.has(id))id=stem+'-'+(++n);
    ids.add(id);
    tokens[i].attrSet('id',id);
    if(tokens[i].tag==='h2')sections.push({id,title});
    parts.push({id,title:readable([heading]).trim(),text:''});
    i++;
  }
  for(const part of parts)part.text=part.text.replace(/\s+/g,' ').trim();
  return {sections,parts,html:md.renderer.render(tokens,md.options,env)};
}
