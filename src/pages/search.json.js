import {products} from '../products.js';
import {posts} from '../data.js';
import {releases} from '../releases.js';
export function GET(){
 const rows=[['实验室','/lab/','视频码率 持仓盈亏 SHA-256 校验'],['开发碎片 · 主题同步','/notes/#theme','localStorage Cookie'],['产品幕后 · 地图与出口','/notes/#routes','RouteCheck 网络'],['项目时间线','/open/','公开数据']];
 for(const p of products){
  rows.push([p.name,p.domain,p.summary+' '+p.platform]);
  if(p.download)rows.push([p.name+' · 下载',p.download,p.platform]);
  for(const d of p.documents)rows.push([p.name+' · '+d.label,d.url,d.md]);
 }
 for(const post of posts)rows.push([post.title,'/blog/'+post.slug+'/',post.tag+' '+post.text]);
 for(const r of releases)rows.push([r.p.name+' '+r.version,'/changelog/#'+r.id,r.summary+' '+r.notes]);
 return Response.json(rows);
}
