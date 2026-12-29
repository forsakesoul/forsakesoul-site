# Forsakesoul 个人站

使用 Node 24 和 Python 3。运行 `npm ci`、`npm run build`、`npm test`，本地用 `npm run preview` 预览。只部署 dist，根路径为 https://forsakesoul.cc/ 。不适用于带仓库名的子目录预览。

- 产品数据在 src/data.js，文档导航在 src/pages/docs.astro。
- 文章放在 src/posts，沿用现有 frontmatter 格式。只有 published 为 true 的文章会生成页面并进入 RSS。私有资料不要放进公开仓库，即使标记为草稿。
- preview/home.png 是本地桌面和窄屏预览。
- 全部 Astro 依赖仅用于构建。当前 npm audit 提示 SVGO 依赖链存在风险，构建仅使用仓库内可信素材，禁止自动构建外部投稿或未知 SVG。升级上游后重跑完整审计。

发布由 main 分支上的 Publish static site 工作流手动触发。构建和校验通过后，GitHub Pages 只发布 dist 目录。
