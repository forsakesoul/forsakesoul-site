# Forsakesoul 个人站

使用 Node 24 和 Python 3。运行 `npm ci`、`npm run build`、`npm test`，本地用 `npm run preview` 预览。只部署 dist，根路径为 https://forsakesoul.cc/ 。不适用于带仓库名的子目录预览。

- 产品数据、图片引用和文档入口统一维护在 src/products.js。
- 文章放在 src/posts，沿用现有 frontmatter 格式。只有 published 为 true 的文章会生成页面并进入 RSS。私有资料不要放进公开仓库，即使标记为草稿。
- preview/home.png 是本地桌面和窄屏预览。
- 全部 Astro 依赖仅用于构建。当前 npm audit 提示 SVGO 依赖链存在风险，构建仅使用仓库内可信素材，禁止自动构建外部投稿或未知 SVG。升级上游后重跑完整审计。

发布由 main 分支上的 Publish static site 工作流手动触发。构建和校验通过后，GitHub Pages 只发布 dist 目录。

## 产品站

完成构建和测试后，运行 `node ops/export-products.mjs <新目录>` 生成四份独立 Pages 产物。脚本只写本地新目录，不推送。产品仓库名为对应子域名前缀加 `-site`。每个仓库只发布自己的产物，保留 CNAME 和 .nojekyll。主站工作流只发布主站，产品内容有变更时还需单独同步对应站点并检查在线链接。原产品仓库仍负责安装包、原站及自动更新。
