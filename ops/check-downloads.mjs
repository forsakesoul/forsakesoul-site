import {targets,verify} from './downloads.mjs';
import {appendFileSync} from 'node:fs';

const full=process.env.FULL_CHECK==='true';
async function get(path,headers={}) {
  return fetch('https://forsakesoul.cc'+path,{
    headers:{'User-Agent':'Forsakesoul-Health/1.0',...headers},
    signal:AbortSignal.timeout(30000),redirect:'error'
  });
}
async function inspect() {
  const [build,page]=await Promise.all([get('/build.json'),get('/downloads/')]);
  if(!build.ok||!page.ok)throw Error('Download index unavailable');
  const {installers}=await build.json(),html=await page.text();
  const checks=[];
  for(const repo of ['palmhelm','nakama','RouteCheck','leek-desktop']){
    const {version,files}=installers[repo];
    for(const {platform,path} of targets(repo,version)){
      const file=files.find(f=>f.platform===platform);
      if(file?.path!==path||!Number.isSafeInteger(file.size)||file.size<=0||file.size>52428800||
        !/^[a-f0-9]{64}$/.test(file.sha256)||!html.includes('href="'+path+'"')||
        !html.includes('<code>'+file.sha256+'</code>'))throw Error('Download page mismatch: '+path);
      checks.push(file);
    }
  }
  for(const file of checks){
    const response=await get(file.path,full?{}:{Range:'bytes=0-0'});
    if(response.status!==(full?200:206)||(!full&&response.headers.get('content-range')!=='bytes 0-0/'+file.size)||
       Number(response.headers.get('content-length'))!==(full?file.size:1)){
      await response.body?.cancel();
      throw Error(file.path+' unexpected size or HTTP '+response.status);
    }
    const bytes=Buffer.from(await response.arrayBuffer());
    if(full)verify({...file,name:file.path},bytes);
    else if(bytes.length!==1)throw Error('Empty range '+file.path);
    console.log(file.path,full?'SHA-256 OK':'Range OK');
  }
  return checks.length;
}
for(let attempt=0;attempt<2;attempt++){
  try{
    const count=await inspect();
    if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      '\nDownloads: '+count+' passed ('+(full?'SHA-256':'range and size')+').\n');
    break;
  }catch(error){
    if(attempt)throw error;
    console.warn(error.message);
    await new Promise(resolve=>setTimeout(resolve,15000));
  }
}
