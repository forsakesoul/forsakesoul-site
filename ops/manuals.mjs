// Only reviewed public files can become a page. Store source, never executable HTML.
const extras = {
  palmhelm: {'handoff':'docs/handoff.html',privacy:'docs/privacy.html'},
  nakama: {guide:'docs/guide.zh-CN.md',reference:'docs/reference.zh-CN.md'},
  RouteCheck: {guide:'docs/guide.md',example:'docs/example.yaml'},
  'leek-desktop': {guide:'docs/guide.md'},
  'awesome-skills': {install:'docs/install.zh-CN.md'}
};
export function manuals(repo,get,file,md) {
  const pages = {overview:{file,md}};
  for(const [id,path] of Object.entries(extras[repo])){
    const result=get('contents/'+path+'?ref=main');
    let text=Buffer.from(result.content,'base64').toString('utf8');
    if(path.endsWith('.html')){
      const body=text.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1];
      if(!body)throw Error('Review layout of '+path);
      text=body.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
        .replace(/<h([1-6])[^>]*>/gi,(_,n)=>'\n\n'+'#'.repeat(Number(n))+' ')
        .replace(/<li>/gi,'\n- ').replace(/<\/(p|h\d|ul)>/gi,'\n\n')
        .replace(/<a href="(https:\/\/[^"]+)">([^<]+)<\/a>/gi,'[$2]($1)')
        .replace(/<[^>]+>/g,'').replaceAll('&amp;','&').replace(/← Palmhelm/,'').trim();
    }
    if(!text.trim()||text.length>400000)throw Error('Review '+path);
    pages[id]={file:path,md:text};
  }
  return pages;
}
