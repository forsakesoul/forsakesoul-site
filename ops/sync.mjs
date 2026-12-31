import {manuals} from './manuals.mjs';
import {screenshots} from './screenshots.mjs';
import {skills} from './skills.mjs';
import {hasInstallers,installers} from './downloads.mjs';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import './project-history.mjs';
const catalog={};
for(const [repo,file='README.zh-CN.md',quickStart='快速上手'] of [
  ['palmhelm'], ['nakama'], ['RouteCheck','README.md'], ['awesome-skills'],
  ['leek-desktop','README.md','第一次使用'],
]){
  const get=path=>JSON.parse(execFileSync('gh',['api','repos/forsakesoul/'+repo+'/'+path],{encoding:'utf8',maxBuffer:4000000,timeout:30000}));
  const data=get('contents/'+file+'?ref=main');
  const md=Buffer.from(data.content,'base64').toString('utf8');
  const topics=[...md.replace(/^```[^]*?^```.*$/gm,'').matchAll(/^## ([^\r\n]+)$/gm)]
    .map(m=>m[1].trim()).filter(s=>/^[\p{L}\p{N} ·、与？（） /-]{1,40}$/u.test(s)).slice(0,12);
  if(!topics.length)throw Error('No document sections in '+repo);
  // Pull prose from the quick start, keep links pointing to the maintained source.
  const intro=md.replace(/\r\n/g,'\n').split(new RegExp('^## '+quickStart+'[ \\t]*$','m'))[1]?.split(/^#{1,3} /m)[0]??'';
  const steps=intro.split(/\n\s*\n/).flatMap(p=>p.trim().split(/\n(?=\d+\. )/))
    .filter(p=>p&&!p.startsWith('```')&&!p.includes('<img'))
    .map(p=>p.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*|`/g,'').replace(/^> /,'').trim());
  if(!steps.length||intro.length>6000||intro.includes('```'))throw Error('Review quick start for '+repo);
  const release=hasInstallers(repo)?get('releases/latest'):get('releases?per_page=30').find(r=>!r.draft&&!r.prerelease);
  if(release&&!/^[a-zA-Z0-9_.+-]{1,64}$/.test(release.tag_name))throw Error('Invalid release');
  catalog[repo]={file,quickStart,topics,stepsFromReadme:steps,version:release?.tag_name??null};
  catalog[repo].manuals=manuals(repo,get,file,md);
  catalog[repo].images=screenshots(repo,get);
  if(repo==='awesome-skills'){
    const en=get('contents/README.md?ref=main');
    catalog[repo].skills=skills(md,Buffer.from(en.content,'base64').toString('utf8'));
    catalog[repo].updated=get('commits?path=README.zh-CN.md&per_page=1')[0].commit.committer.date.slice(0,10);
  }
  if(hasInstallers(repo)){
    catalog[repo].files=installers(repo,release);
    catalog[repo].published= new Date(release.published_at).toISOString().slice(0,10);
  }
  console.log(repo,topics.length,catalog[repo].version);
}
writeFileSync('src/catalog.json',JSON.stringify(catalog,null,2)+'\n');
