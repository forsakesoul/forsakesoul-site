import {createHash} from 'node:crypto';
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs';
const sha=process.env.GITHUB_SHA;
if(!/^[0-9a-f]{40}$/.test(sha))throw Error('Missing build revision');
const catalog=createHash('sha256').update(readFileSync('src/catalog.json')).update(readFileSync('src/history.json')).digest('hex');
const current={sha,catalog};
if(process.argv[2]==='stamp'){
  current.syncedAt=new Date().toISOString();
  current.installers=Object.fromEntries(Object.entries(JSON.parse(readFileSync('src/catalog.json')))
    .filter(([,entry])=>entry.files)
    .map(([repo,{version,files}])=>[repo,{version,files:files.map(({platform,path,size,sha256})=>({platform,path,size,sha256}))}]));
  writeFileSync('dist/build.json',JSON.stringify(current)+'\n');
}else{
  let publish=true;
  if(process.env.GITHUB_EVENT_NAME==='schedule'){
    const response=await fetch('https://forsakesoul.cc/build.json',{redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error('Could not verify published revision');
    const live=await response.json();
    publish=live.sha===sha&&live.catalog!==catalog;
    if(!publish)console.log(live.sha===sha?'Product data unchanged':'Keep the published revision until a manual release');
  }
  appendFileSync(process.env.GITHUB_OUTPUT,'publish='+publish+'\n');
}
