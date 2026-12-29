import {readFileSync,readdirSync} from 'node:fs';
import {parse} from 'yaml';
const paths=new Set();
for(const name of readdirSync('src/posts').filter(n=>n.endsWith('.md'))){
  const source=readFileSync('src/posts/'+name,'utf8');
  const parts=source.match(/^---\r?\n([\s\S]+?)\r?\n---\r?\n([\s\S]+)$/);
  if(!parts)throw Error('Invalid Markdown header in '+name);
  const m=parse(parts[1]);
  if(m.published===false)continue;
  if(m.published!==true||!['title','slug','date','tag','description'].every(k=>typeof m[k]==='string'&&m[k].trim())
    ||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.slug)||paths.has(m.slug)||!/^\d{4}-\d\d-\d\d$/.test(m.date)
    ||new Date(m.date).toISOString().slice(0,10)!==m.date||!parts[2].trim())throw Error('Invalid or duplicate post: '+name);
  paths.add(m.slug);
}
