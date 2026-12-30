const sources = import.meta.glob("./posts/*.md", {eager:true,query:"?raw",import:"default"});
export const posts = Object.entries(import.meta.glob("./posts/*.md",{eager:true}))
  .filter(([,p])=>p.frontmatter.published===true)
  .map(([file,{frontmatter,Content,getHeadings}])=>({
    ...frontmatter,Content,getHeadings,
    minutes:Math.max(1,Math.ceil((sources[file].split('---').slice(2).join('').match(/[\p{Script=Han}]|[a-zA-Z0-9]+/gu)||[]).length/320)),
    text:sources[file].replace(/^---[\s\S]*?\n---\r?\n/,"").replace(/\s+/g," ")
  }))
  .sort((a,b)=>b.date.localeCompare(a.date));
