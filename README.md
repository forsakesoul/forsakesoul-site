# Forsakesoul 个人站

使用 Node 24 和 Python 3。运行 `npm ci`、`npm run build`、`npm test`，本地用 `npm run preview` 预览。只部署 dist，根路径为 https://forsakesoul.cc/ 。不适用于带仓库名的子目录预览。

- 产品数据、图片引用和文档入口统一维护在 src/products.js。
- 文章放在 src/posts，沿用现有 frontmatter 格式。只有 published 为 true 的文章会生成页面并进入 RSS。私有资料不要放进公开仓库，即使标记为草稿。
- preview/home.png 是本地桌面和窄屏预览。
- 全部 Astro 依赖仅用于构建。当前 npm audit 提示 SVGO 依赖链存在风险，构建仅使用仓库内可信素材，禁止自动构建外部投稿或未知 SVG。升级上游后重跑完整审计。

发布由 main 分支上的 Publish static site 工作流手动触发。构建和校验通过后，GitHub Pages 只发布 dist 目录。

## 产品站

完成构建和测试后，运行 `node ops/export-products.mjs <新目录>` 生成五份独立 Pages 产物。脚本只写本地新目录，不推送。产品仓库名为对应子域名前缀加 `-site`。每个仓库只发布自己的产物，保留 CNAME 和 .nojekyll。主站工作流只发布主站，产品内容有变更时还需单独同步对应站点并检查在线链接。原产品仓库保留历史资源、更新源和入口跳转。入口在上游由脚本生成时，需同时保留生成器中的跳转。

## 写作和同步

在 src/posts 新建 Markdown 后运行 `npm run build && npm test`。构建会检查文章路径是否重复、日期和必填字段，测试检查站内链接、RSS、站点地图、分享图片和脚本策略。Markdown 中的本地图片建议放在 src/media 下，用相对路径引用，Astro 会在构建时处理。搜索只读取已发布文章。更改 src/reader.js 或 src/cards.js 时须先更新对应的 Cloudflare 响应头策略中的 SHA-256（卡片脚本仅用于主站首页和产品列表），切换期间保留旧摘要直到边缘缓存过期。不要启用任意内联脚本。

`npm run sync` 通过已登录的 gh 读取五个公开产品仓库的 README 二级标题、快速上手正文和最新非预发布版本，更新 src/catalog.json。文档页以纯文本展示快速上手段落，并链接到原文对应章节。版本信息展示在个人站产品卡片和文档页。没有正式版本的产品不显示版本号。同步不复制外部 HTML 或执行这些仓库的代码。

主站手动发布前刷新产品数据。GitHub 计划在每小时的第 16 和 46 分钟（UTC）检查更新，只有线上 build.json 对应当前 main 且产品数据有变化时才自动重新部署。读取失败时保留在线版本。分支有待发布提交、回滚后版本不同或没有变化时跳过。定时运行可能延迟。重新运行历史成功的手动发布可以恢复对应提交，产品目录仍按该工作流规则生成。回滚站点不会删除 Git 历史。

## 下载中心

构建需要可读取公开 Release 的 gh 登录态，CI 使用只读 GH_TOKEN。npm run sync 从四款应用的最新正式版选取 ops/downloads.mjs 列出的安装包，记录资产 ID、大小及 SHA-256。npm run build 在 Astro 清空并生成 dist 后下载到 dist/downloads/files/，每个平台使用不带版本号的固定路径，只保留当前版本。浏览器下载时沿用上游文件名。文件缺失、超出 50 MiB 或校验失败时停止发布，不替换线上版本。安装包不提交到 Git。产品站始终链接主站 /downloads/#产品标识，新版本无需重发产品站。

Cloudflare 在主站 /downloads/files/ 上限制每 IP 每 10 秒 8 次请求，超限阻止 10 秒。仅允许 GET 和 HEAD，拒绝查询参数和带外站 Referer 的请求。允许无 Referer 的直链。安装包由 R2 Worker 以 no-store 响应，避免升级后下载到旧文件。下载页的响应头策略只匹配 /downloads/ 和 /downloads/index.html。修改 src/downloads.js 时同步维护该规则的 SHA-256，保留旧摘要至缓存过期。浏览器无法识别芯片时，用户仍可手动选择全部安装包。

下载中心的版本、构建时间、大小和 SHA-256 随发布写入 /build.json。健康巡检核对下载页链接、校验值和首字节响应的总大小。每天北京时间 03:37 的计划及手动巡检完整下载核对 SHA-256。GitHub 可能延迟执行。

## 产品内容维护

五个产品页共用 src/Showcase.astro。主站按既有发布计划刷新 /product-data.json，独立站读取其中的版本、发布摘要和中英文技能表。请求失败时沿用导出快照。客户端只把数据作为文本显示。安装命令仍通过 npx 从上游获取技能。完整文档、源码及备用地址保留外链。

ops/screenshots.mjs 按明确的仓库和路径匹配图片，比较 Git blob 并校验新图片格式。主站同步时更新图片，独立站的图片、视频和手写内容需复核后重新导出。新图或连续三个正式版本未覆盖仓库快照时，检查 Actions 警告。更新快照前请核对功能、安装条件和视频。

public/films 来自 Palmhelm 与 Nakama 的 docs/media 和 RouteCheck 的 gh-pages 分支。地球底图来自 RouteCheck 原站的 Natural Earth 线路图。产品 CSP 仅允许同源视频、指定哈希脚本和主站数据地址。修改 src/showcase.js 后先为五个子域名首页和主站五个详情页更新边缘响应头哈希，保留旧摘要覆盖缓存期，再运行构建、测试及 ops.monitor.release_policy()。

## 私有媒体与安装包

公开地址不变。ops/wrangler.json 只接管六站列出的静态资源路径，保留主站其余路径的地理分流。CSS 由 Pages 提供。保留源素材和完整本地构建。CI 在 stage --pages 全部上传校验成功后，从临时 dist 移除已接管且镜像不依赖的资源，再打包 Pages。首尔和北京备用线路需要直接读取 Pages，保留站点地图所列页面引用的 _astro 文件以及 mark.svg、stack.svg、share.png。先发布主站并确认新资源返回 X-Site-Storage: R2，再用完整构建导出独立站并替换旧产物，保留 Git 元数据。独立站只打包首页和 404 引用的 CSS 及页面文件。恢复时从完整构建补传桶中资源，或恢复清理前的发布流程和五站版本后再撤销相应路由。资源请求通过 forsakesoul-media Worker 访问同名 Standard 桶，禁止开启 r2.dev、公开桶域名或 workers.dev。不要将令牌写入仓库。

主站 Actions 使用仅授权该桶对象读写的 R2_ACCESS_KEY_ID、R2_SECRET_ACCESS_KEY。ops/media.py stage 核对安装包 SHA-256，按内容摘要存储版本，跳过已有的相同内容，用 Content-MD5 与单次上传 ETag 检查传输。Pages 成功后一次切换 active.json。线上检查确认八个固定 URL 的来源和大小后才清除旧安装包。失败时检查具体阶段，切换前保留原指针，切换后检查失败保留旧包供恢复。新旧内容哈希图片可同时存在，以兼容缓存及独立站。

更新 Worker 前执行 npm test 和 wrangler deploy --dry-run --config ops/wrangler.json。经授权部署后检查 X-Site-Storage、Range、缓存和 Referer。Cloudflare WAF 先拦截盗链和异常请求，Worker 在访问 R2 前按 IP 分开限流，安装包每 10 秒 8 次，媒体每 10 秒 80 次。限流按边缘位置近似执行，无法封顶全局账单。匿名直链允许无 Referer。媒体全量 GET 可缓存，安装包不缓存。Workers 免费请求额度由账号共享，分布式流量仍可能耗尽额度。

外观偏好使用各站 localStorage，并通过 Secure、SameSite=Lax 的父域 Cookie 同步 auto、light、dark。首次访问迁移已保存的选择，未选择时跟随系统。修改 preferences.js 时同步五条响应头规则的脚本摘要，修改 reader.js 时同步通用和文章规则，保留旧摘要直到所有站点缓存过期。

## 站内指南、搜索和产品体验

- `ops/manuals.mjs` 明确列出可公开的文档，`ops/screenshots.mjs` 维护图片白名单。定时同步会将正文纳入 catalog 摘要。不要把访问令牌、未发布文件或运行时 HTML 模板放进文档。Markdown 在构建时渲染，禁用原始 HTML，代码块不执行。
- `/docs/<产品>/` 是站内阅读入口，原有 `/docs/#<产品>` 保留。新增指南要同时维护产品链接、目录和站点地图，并验证内部锚点。搜索在首次打开时按需读取 `/search.json`，查询在本地执行。
- `/en/` 和 `/en/<产品>/` 提供英文产品介绍和下载，中文指南、独立站和原有语言锚点继续可用。修改共享交互 `src/explore.js` 前按主题脚本同样的范围核对五类响应头规则，分别保留两个脚本的 SHA-256。旧摘要在缓存过期前保留。
- `/changelog/<产品>.xml` 提供最近五条正式版本，锚点随窗口滚动。公开时间线只用公开仓库和文章，不向浏览器下发后台统计。实验室在本地计算，产品试用采用模拟数据。反馈沿用邮件。
- 主站代码、依赖或缓存安装包有变动时，同步复核 admin 的已审查提交与首尔预检环境，不能放宽仅允许文章和配图差异的限制。
