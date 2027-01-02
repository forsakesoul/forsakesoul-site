import MarkdownIt from 'markdown-it';
const assets = import.meta.glob('./media/*.{jpg,png}',{eager:true,import:'default'});
const aliases = {'overview.png':'probelet.png','disguise.png':'probelet-disguise.png','route-preview.png':'routecheck.png','toolkit.jpg':'skills-noflag.jpg','skills.jpg':'skills-noflag.jpg','nakama.jpg':'feature-roles.jpg'};
function picture(token){
  const name=token.attrGet('src').split('/').pop();
  // Aliases also keep pictures with a flag, which the screenshot script may bring back, off every page.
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
// Turn the README wrappers GitHub renders into Markdown. Code keeps its exact text, unknown tags stay literal.
const attrs='(?:"[^"]*"|\'[^\']*\'|[^\'">])*';
const tags=(names,flags='gi')=>new RegExp('</?(?:'+names+')(?=[\\s/>])'+attrs+'>',flags);
const wrappers='p|div|h[1-6]|table|thead|tbody|tr|td|th|summary|details|picture|source|center|video';
const wrapped=new RegExp('^[ \\t]*</?(?:'+wrappers+')(?=[\\s/>]).*(?:\\n[ \\t]*\\S.*)*','gim');
const attr=(tag,name)=>{const m=tag.match(new RegExp('\\s'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i'));return m?.[1]??m?.[2]??''};
function normalize(md,source){
  const kept=[], keep=text=>'\uE000'+(kept.push(text)-1)+'\uE001';
  const lines=source.split('\n');
  for(const {type,map} of md.parse(source,{}))if(type==='fence'||type==='code_block'){
    lines[map[0]]=keep(lines.slice(map[0],map[1]).join('\n'));
    lines.fill(null,map[0]+1,map[1]);
  }
  return lines.filter(line=>line!==null).join('\n')
    .replace(/(?<![\\`])(`+)(?!`)(?:(?!\n[ \t]*\n)[^\uE000])*?(?<!`)\1(?!`)/g,text=>keep(text))
    // Indentation inside a wrapper would read as a code block once the wrapper is gone.
    .replace(wrapped,block=>block.replace(/^[ \t]+/gm,''))
    .replace(tags('img'),tag=>{
      const src=attr(tag,'src');
      return !src||/^(?:[a-z]+:|\/\/)/i.test(src)?'':'!['+attr(tag,'alt').replace(/\[/g,'(').replace(/\]/g,')').replaceAll('\\','')+'](<'+src+'>)';
    })
    .replace(tags('sub|sup|ins|kbd|strong|b'),'')
    .replace(new RegExp('(<a(?=\\s)'+attrs+'>)((?:(?!<a\\s)[^])*?)</a>','gi'),(_,tag,body)=>{
      const href=attr(tag,'href'), text=body.trim().replace(/\s+/g,' ');
      return href&&!/[<>\n]/.test(href)&&md.validateLink(href.trim())?'['+text+'](<'+href.trim()+'>)':text;
    })
    .replace(tags('a|br'),' ')
    .replace(new RegExp('[ \\t]*'+tags(wrappers).source+'[ \\t]*','gi'),'\n')
    .replace(/^[ \t]*(https:\/\/github\.com\/user-attachments\/assets\/[\w-]+)[ \t]*$/gm,'[在 GitHub 观看演示视频 ↗]($1)')
    .replace(/^# /gm,'## ')
    .replace(/\uE000(\d+)\uE001/g,(text,i)=>kept[i]??text);
}
// A badge whose image is not published leaves a link nobody can see or name.
function dropEmptyLinks(tokens){
  for(let i=tokens.length-1;i>=0;i--){
    if(tokens[i].type!=='link_open')continue;
    const end=tokens.findIndex((t,j)=>j>i&&t.type==='link_close');
    if(!tokens.slice(i,end).some(t=>t.type==='image'?picture(t):t.content.trim()))tokens.splice(i,end-i+1);
  }
}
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
    // The download center has only the newest installers. Release lists, notes and every other attachment stay upstream.
    if(p.download && p.files?.some(f=>url.href===p.repo+'/releases/latest/download/'+f.name))dest=p.download;
    token.attrSet('href',dest);
    return self.renderToken(tokens,i,opts);
  };
  if(page.file.endsWith('.yaml'))return {sections,parts:[{id:'',title:'',text:page.md.replace(/\s+/g,' ').trim()}],html:'<pre><code>'+escape(page.md)+'</code></pre>'};
  const env={}, tokens=md.parse(normalize(md,page.md),env);
  for(const token of tokens)if(token.type==='inline')dropEmptyLinks(token.children);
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
