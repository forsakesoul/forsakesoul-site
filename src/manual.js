import MarkdownIt from 'markdown-it';
const assets = import.meta.glob('./media/*.{jpg,png}',{eager:true,import:'default'});
const aliases = {'overview.png':'probelet.png','disguise.png':'probelet-disguise.png','route-preview.png':'routecheck.png','toolkit.jpg':'skills.jpg'};
export function renderManual(p,page) {
  const md = new MarkdownIt({html:false});
  const sections=[], ids=new Set();
  const base = new URL(p.repo+'/blob/main/');
  const current = new URL(page.file,base);
  const escape=md.utils.escapeHtml;
  md.renderer.rules.image=(tokens,i)=>{
    const token=tokens[i], name=token.attrGet('src').split('/').pop();
    const image=assets['./media/'+(aliases[name]||name)];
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
  md.renderer.rules.heading_open=(tokens,i,opts,env,self)=>{
    const title=tokens[i+1].content.replace(/[*`]/g,'');
    const stem=title.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replaceAll(' ','-')||'part';
    let id=stem,n=0;
    while(ids.has(id))id=stem+'-'+(++n);
    ids.add(id);
    tokens[i].attrSet('id',id);
    if(tokens[i].tag==='h2')sections.push({id,title});
    return self.renderToken(tokens,i,opts);
  };
  if(page.file.endsWith('.yaml'))return {sections,html:'<pre><code>'+escape(page.md)+'</code></pre>'};
  const source=page.md.replace(/<img\b[^>]*src="([^"]+)"[^>]*>/gi,(tag,src)=>src.startsWith('https:')?'':'!['+(tag.match(/alt="([^"]*)"/)?.[1]||'')+']('+src+')')
    .replace(/<\/?(?:a|br|td|tr|table|summary|details|picture|source|strong|p|div|h1|h2|sup|center|b|video)\b[^>]*>/gi,' ')
    .replace(/^# /gm,'## ');
  return {sections,html:md.render(source)};
}
