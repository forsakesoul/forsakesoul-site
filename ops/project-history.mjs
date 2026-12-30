import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const records={};
for(const name of ['palmhelm','nakama','RouteCheck','awesome-skills','leek-desktop']){
 const get=suffix=>JSON.parse(execFileSync('gh',['api','repos/forsakesoul/'+name+suffix],{encoding:'utf8',timeout:30000,maxBuffer:8000000}));
 const {stargazers_count:stars,created_at}=get('');
 if(!Number.isSafeInteger(stars)||stars<0)throw Error('Missing stars');
 const updates=get('/releases?per_page=12').filter(x=>!x.draft&&!x.prerelease&&x.published_at).slice(0,5)
   .map(x=>({version:x.tag_name,day:new Date(x.published_at).toISOString().slice(0,10),title:(x.name||'').slice(0,120)}));
 records[name]={stars,created:new Date(created_at).toISOString().slice(0,10),updates};
 console.log(name,stars,updates.length);
}
writeFileSync('src/history.json',JSON.stringify(records,null,2)+'\n');
