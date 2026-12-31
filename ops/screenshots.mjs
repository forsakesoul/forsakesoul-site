import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const images={
  palmhelm:{'media/readme-direct.jpg':'readme-direct.jpg','media/palmhelm-a-zh.jpg':'palmhelm.jpg',...Object.fromEntries(['read','queue','approve'].map(name=>['media/readme-'+name+'-zh.jpg','readme-'+name+'-zh.jpg']))},
  nakama:{'media/feature-roles.jpg':'feature-roles.jpg','media/feature-engines.jpg':'feature-engines.jpg','media/feature-members.jpg':'feature-members.jpg','media/feature-projects.jpg':'feature-projects.jpg','media/nakama-social-preview.jpg':'nakama.jpg','media/nakama-usage-zh.png':'nakama-usage-zh.png','media/feature-restore.jpg':'feature-restore.jpg','media/feature-handoff.jpg':'feature-handoff.jpg'},
  RouteCheck:{'route-preview.png':'routecheck.png'},
  'awesome-skills':{'media/review.jpg':'review.jpg','media/video.jpg':'video.jpg','media/toolkit.jpg':'skills.jpg'},
  'leek-desktop':{'images/list.png':'list.png','images/crypto.png':'crypto.png','images/themes-light.png':'themes-light.png','images/themes-dark.png':'themes-dark.png','images/overview.png':'probelet.png','images/disguise.png':'probelet-disguise.png',...Object.fromEntries(['panel','kline','float','alert','holdings'].map(name=>['images/'+name+'.png',name+'.png']))}
};
function blob(bytes) {
  return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
}
export function screenshots(repo,get) {
  const tree=get('git/trees/main?recursive=1');
  if(tree.truncated) throw Error('Incomplete tree for '+repo);
  const revisions={};
  for(const [path,name] of Object.entries(images[repo])){
    const item=tree.tree.find(x=>x.path==='docs/'+path);
    if(!item || item.type!=='blob' || item.size>5000000) throw Error('Review '+repo+'/'+path);
    revisions[name]=item.sha;
    const local='src/media/'+name;
    if(existsSync(local)&&blob(readFileSync(local))===item.sha)continue;
    const bytes=execFileSync('gh',['api','repos/forsakesoul/'+repo+'/git/blobs/'+item.sha,'-H','Accept: application/vnd.github.raw+json'],{timeout:30000,maxBuffer:5000000});
    const prefix=name.endsWith('.png')?'89504e470d0a1a0a':'ffd8ff';
    if(blob(bytes)!==item.sha || !bytes.toString('hex',0,8).startsWith(prefix)) throw Error('Invalid image '+path);
    writeFileSync(local,bytes);
    console.warn('::warning::Refresh exported product site for '+repo+' after reviewing '+name);
  }
  return revisions;
}
