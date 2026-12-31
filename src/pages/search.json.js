import {products} from '../products.js';
import {posts} from '../data.js';
import {releases} from '../releases.js';
import {plain,renderManual} from '../manual.js';
// Match by module, not slug: a draft may share the slug of a published post.
const sources=Object.values(import.meta.glob('../posts/*.md',{eager:true}));
// [name, url, text, kind, product, heading]. Cached scripts read only the first three columns.
export function GET(){
 const rows=[['实验室','/lab/','视频码率 持仓盈亏 SHA-256 校验'],['开发碎片 · 主题同步','/notes/#theme','localStorage Cookie'],['产品幕后 · 地图与出口','/notes/#routes','RouteCheck 网络'],['项目时间线','/open/','公开数据']].map(row=>[...row,'页面','']);
 for(const p of products){
  rows.push([p.name,p.domain,p.summary+' '+p.platform,'产品',p.name]);
  if(p.download)rows.push([p.name+' · 下载',p.download,p.platform,'下载',p.name]);
  for(const d of p.documents)for(const {id,title,text} of renderManual(p,d).parts){
   const name=p.name+' · '+d.label;
   rows.push(id?[name+' · '+(title||id),d.url+'#'+id,text,'文档',p.name,title||id]:[name,d.url,text,'文档',p.name]);
  }
 }
 for(const post of posts){
  const source=sources.find(m=>m.Content===post.Content).rawContent();
  rows.push([post.title,'/blog/'+post.slug+'/',post.tag+' '+plain(source),'文章',products.find(p=>p.article===post.slug)?.name??'']);
 }
 for(const r of releases)rows.push([r.p.name+' '+r.version,'/changelog/#'+r.id,plain(r.notes.startsWith(r.summary)?r.notes:r.summary+'\n\n'+r.notes),'更新',r.p.name]);
 return Response.json(rows);
}
