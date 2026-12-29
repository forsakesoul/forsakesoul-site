const sources = import.meta.glob("./posts/*.md", {eager:true,query:"?raw",import:"default"});
export const posts = Object.entries(import.meta.glob("./posts/*.md",{eager:true}))
  .filter(([,p])=>p.frontmatter.published===true)
  .map(([file,{frontmatter,Content,getHeadings}])=>({
    ...frontmatter,Content,getHeadings,
    text:sources[file].replace(/^---[\s\S]*?\n---\r?\n/,"").replace(/\s+/g," ")
  }))
  .sort((a,b)=>b.date.localeCompare(a.date));
