import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const catalog={};
for(const repo of ['palmhelm','nakama','RouteCheck','awesome-skills']){
  const file=repo==='RouteCheck'?'README.md':'README.zh-CN.md';
  const get=path=>JSON.parse(execFileSync('gh',['api','repos/forsakesoul/'+repo+'/'+path],{encoding:'utf8',maxBuffer:4000000,timeout:30000}));
  const data=get('contents/'+file+'?ref=main');
  const md=Buffer.from(data.content,'base64').toString('utf8');
  const topics=[...md.replace(/^```[^]*?^```.*$/gm,'').matchAll(/^## ([^\r\n]+)$/gm)]
    .map(m=>m[1].trim()).filter(s=>/^[\p{L}\p{N} ·、与？（） /-]{1,40}$/u.test(s)).slice(0,12);
  if(!topics.length)throw Error('No document sections in '+repo);
  const release=get('releases?per_page=30').find(r=>!r.draft&&!r.prerelease);
  if(release&&!/^[a-zA-Z0-9_.+-]{1,64}$/.test(release.tag_name))throw Error('Invalid release');
  catalog[repo]={file,topics,version:release?.tag_name??null};
  console.log(repo,topics.length,catalog[repo].version);
}
writeFileSync('src/catalog.json',JSON.stringify(catalog,null,2)+'\n');
