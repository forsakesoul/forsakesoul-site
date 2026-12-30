export function skills(zh,en) {
  function rows(md) {
    let category;
    const result=new Map();
    for (const line of md.split('\n')) {
      if(line.startsWith('### ')) category=line.slice(4).trim();
      const row=line.match(/^\| \[`([a-z0-9-]+)`\]\(\.\/\1\) \| (.+?) \| \[/);
      if(!row) continue;
      if(!category || result.has(row[1])) throw Error('Invalid skill '+row[1]);
      result.set(row[1], {category,description:row[2]});
    }
    return result;
  }
  const a=rows(zh),b=rows(en);
  if (!a.size || a.size!==b.size || [...a.keys()].some(key=>!b.has(key))) throw Error('Review bilingual skills tables');
  return [...a].map(([name,zh])=>({name,zh,en:b.get(name)}));
}
