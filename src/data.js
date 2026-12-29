export const products = [
  [
    "Palmhelm",
    "macOS · iPhone",
    "离开电脑，也能在手机上查看 Mac 里的编码任务，回复消息、处理审批。",
    "palmhelm",
    "palmhelm",
  ],
  [
    "Nakama",
    "AI · CLI",
    "让多个编码助手分工协作。一个负责拆任务，其他成员分别实现和审查。",
    "nakama",
    "nakama",
  ],
  [
    "RouteCheck",
    "macOS",
    "对照应用的分流规则和实际出口，在地图上看清网络经过的每一跳。",
    "RouteCheck",
    "RouteCheck",
  ],
  [
    "Awesome Skills",
    "Web",
    "浏览面向 AI 编码助手的技能目录，从具体任务找到可复用的工作方法。",
    "awesome-skills",
    "awesome-skills",
  ],
].map(([name, platform, summary, slug, repo]) => ({
  name,
  platform,
  summary,
  url: "https://forsakesoul.github.io/" + slug + "/",
  repo: "https://github.com/forsakesoul/" + repo,
}));
export const posts = Object.values(
  import.meta.glob("./posts/*.md", { eager: true }),
)
  .map(({ frontmatter, Content }) => ({ ...frontmatter, Content }))
  .filter((post) => post.published === true)
  .sort((a, b) => b.date.localeCompare(a.date));
