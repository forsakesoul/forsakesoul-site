export const posts = Object.values(
  import.meta.glob("./posts/*.md", { eager: true }),
)
  .map(({ frontmatter, Content }) => ({ ...frontmatter, Content }))
  .filter((post) => post.published === true)
  .sort((a, b) => b.date.localeCompare(a.date));
