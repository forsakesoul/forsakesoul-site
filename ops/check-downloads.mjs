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
    const response=await get(file.path,{'Accept-Encoding':'identity',...(!full&&{Range:'bytes=0-0'})});
    if(response.headers.get('x-site-storage')!=='R2'){
      await response.body?.cancel();
      throw Error(file.path+' not served by R2: HTTP '+response.status);
    }
    const complete=response.status===200;
    if(!complete&&(full||response.status!==206||response.headers.get('content-range')!=='bytes 0-0/'+file.size)){
      await response.body?.cancel();
      throw Error(file.path+' unexpected range or HTTP '+response.status);
    }
    // Some edges ignore Range. Cancel early only when the full length is known.
    if(!full&&complete&&response.headers.get('content-length')===String(file.size)){
      const reader=response.body.getReader();
      const first=await reader.read();
      await reader.cancel();
      if(!first.value?.length)throw Error('Empty response '+file.path);
      console.log(file.path,'Full size and first bytes OK');
      continue;
    }
    // A proxy may stream a valid response without a Content-Length header.
    const bytes=Buffer.alloc(complete?file.size:1);
    let received=0;
    for await(const chunk of response.body){
      if(received+chunk.length>bytes.length)throw Error('Oversized response '+file.path);
      bytes.set(chunk,received);
      received+=chunk.length;
    }
    if(received!==bytes.length)throw Error('Truncated response '+file.path);
    if(complete)verify({...file,name:file.path},bytes);
    console.log(file.path,complete?'SHA-256 OK':'Range OK');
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
