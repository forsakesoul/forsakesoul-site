import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync} from 'node:fs';
const records={};
for(const name of ['palmhelm','nakama','RouteCheck','awesome-skills','leek-desktop']){
 const get=suffix=>JSON.parse(execFileSync('gh',['api','repos/forsakesoul/'+name+suffix],{encoding:'utf8',timeout:30000,maxBuffer:8000000}));
 const {stargazers_count:stars,created_at}=get('');
 if(!Number.isSafeInteger(stars)||stars<0)throw Error('Missing stars');
 const updates=get('/releases?per_page=12').filter(x=>!x.draft&&!x.prerelease&&x.published_at).slice(0,5)
   .map(x=>({version:x.tag_name,day:new Date(x.published_at).toISOString().slice(0,10),notes:(x.body||'').replace(/^#+ What's Changed.*$|^.*Full Changelog.*$| by @\S+ in .*$/gm,'').replace(/https?:\/\/\S+/g,'').replace(/[#*`]/g,'').trim().slice(0,600),body:x.body||"",title:(x.name||'').slice(0,120)}));
 const reviewed=JSON.parse(readFileSync('src/catalog.json','utf8'))[name]?.version;
 if(reviewed && updates.length>=3 && !updates.slice(0,3).some(x=>x.version===reviewed))
   console.warn('::warning::Review '+name+' feature descriptions and video against recent releases');
 records[name]={stars,created:new Date(created_at).toISOString().slice(0,10),updates};
 console.log(name,stars,updates.length);
}
writeFileSync('src/history.json',JSON.stringify(records,null,2)+'\n');
