import probelet from "./media/probelet.png";
import disguise from "./media/probelet-disguise.png";
import history from './history.json';
import catalog from "./catalog.json";
import palm from "./media/palmhelm.jpg";
import nakama from "./media/feature-roles.jpg";
import route from "./media/routecheck.png";
import skills from "./media/skills-noflag.jpg";

export const products = [
  {
    slug: "palmhelm",
    name: "Palmhelm",
    platform: "macOS 15+ · Apple 芯片 · iPhone",
    image: palm,
    alt: "Mac 终端与 iPhone 上的同一条审批请求",
    summary:
      "离开电脑后，用 iPhone 查看 Mac 上的编码任务，回复消息、处理审批。",
    heading: "任务还在跑，人可以离开桌面",
    steps: [
      [
        "连接自己的 Mac",
        "让 Mac 和 iPhone 接入同一 Wi-Fi 或 Tailscale 网络。在 Mac 上打开配对窗口，扫码后核对两端的证书短指纹。",
      ],
      [
        "先从只读开始",
        "新设备默认只读。打开 Herdr 会话或 Rex 里的 Claude Code、Codex 会话，确认手机能读到最新消息，再决定是否开放控制权限。",
      ],
      [
        "按需处理审批",
        "要在手机上操作，须把设备设为可控，并启用对应引擎的审批钩子。涉及文件删除或发布时，先查看完整操作范围。",
      ],
    ],
    links: [
      ["安装与配对", "README.zh-CN.md"],
      ["交接指南", "@handoff.html"],
      ["隐私政策", "@privacy.html"],
    ],
    article: "palmhelm",
  },
  {
    slug: "nakama",
    name: "Nakama",
    platform: "Herdr · Rex · Orca 预览版",
    image: nakama,
    alt: "Nakama 角色分工示意：O1 在白板前规划，W1 和 W2 各自编码，A1 拿放大镜检查",
    summary: "给多个编码助手分配角色，让实现、审查和结果验收各有负责人。",
    heading: "一个项目，三个清楚的角色",
    steps: [
      [
        "Owner 确定交付目标",
        "从一个可以验证的结果开始。比如增加 RSS 订阅，读者需要能从首页找到订阅地址，并从订阅条目回到原文。",
      ],
      [
        "Worker 负责实现",
        "先用一个 Worker 完成完整的小任务。有独立的工作范围时，再增加成员，提前约定各自负责的文件。",
      ],
      [
        "Advisor 独立审查",
        "让 Advisor 检查改动和验证结果，指出遗漏。最终由 Owner 汇总风险，决定是否交付。",
      ],
    ],
    links: [
      ["使用指南", "docs/guide.zh-CN.md"],
      ["在 Herdr 里使用", "docs/guide.zh-CN.md#在-herdr-中运行"],
      ["在 Rex 里使用", "docs/guide.zh-CN.md#在-rex-中运行"],
      ["在 Orca 里使用（预览）", "docs/guide.zh-CN.md#在-orca-中运行预览"],
      ["命令与配置参考", "docs/reference.zh-CN.md"],
    ],
    article: "nakama",
  },
  {
    slug: "routecheck",
    repoName: "RouteCheck",
    name: "RouteCheck",
    platform: "macOS",
    image: route,
    alt: "RouteCheck 界面中的应用列表、线路地图和检查结果",
    summary: "对照应用的分流规则和实际出口，在地图上看清网络经过的每一跳。",
    heading: "同一台 Mac，两个应用走哪条路？",
    steps: [
      [
        "选应用和目标域名",
        "分别选中两个应用，输入同一域名，比较命中的规则、DNS 策略和实际连接进程。",
      ],
      [
        "核对出口",
        "地图按节点名称标注位置。单独授权 Check 后，在基础检查里查看检测站看到的公网出口和耗时。",
      ],
      [
        "在另一台 Mac 复用",
        "通过 YAML 手动带走线路条件。订阅和凭据留在本机，导入后需要重新核对同名策略组的实际出口。",
      ],
    ],
    links: [
      ["使用与迁移指南", "docs/guide.md"],
      ["配置示例", "docs/example.yaml"],
    ],
    article: "routecheck",
  },
  {
    slug: "probelet",
    repoName: "leek-desktop",
    name: "Probelet",
    platform: "macOS · Windows",
    image: probelet,
    alt: "Probelet 自选列表、带提醒线的分时走势和持仓盈亏",
    summary: "从 Mac 菜单栏或 Windows 系统托盘查看自选行情和持仓盈亏，一键切换到服务监控外观。",
    heading: "从自选列表到行情提醒",
    steps: [
      ["添加自选", "搜索代码或名称，点开一只查看分时走势、日线和周线。填入持仓数量和成本价，就能看到今日和累计盈亏。有几台电脑的话，可以登录并开启同步，以后点“立即同步”上传或取回自选，每台电脑每天最多 5 次。持仓和复盘不会上传，不登录也能照常用。"],
      ["把关注的几只留在桌面", "点击菜单栏或托盘图标打开小面板。点右上角的图钉，切换成可调透明度的置顶浮窗。"],
      ["设置行情提醒", "按价格或涨跌幅设置条件，触发时收到系统通知。伪装时，通知里会隐藏名称、代码和数字。"],
      ["写每天的复盘", "点“写复盘”，用自己的编辑器记下当天的想法，可以附上几只自选。Probelet 把复盘保存在本机，不会上传。以后能按日期和股票查找，个股日线图上的圆点表示有复盘提到这只股票。"],
    ],
    preview: {
      image: disguise,
      alt: "同一份自选列表，上方为行情，下方为服务监控外观",
      heading: "一键伪装成服务监控",
      text: "按 ⌃⌥M（Windows 用 Ctrl+Alt+M），名称换成别名，价格显示为毫秒，持仓随之隐藏。在 Mac 上按住 ⌥ 可以临时查看真实行情。",
    },
    links: [
      ["安装说明", "README.md#安装"],
      ["第一次使用", "README.md#第一次使用"],
      ["使用指南", "docs/guide.md"],
    ],
  },
  {
    slug: "skills",
    repoName: "awesome-skills",
    name: "Awesome Skills",
    platform: "Codex · Claude Code",
    image: skills,
    alt: "航海图上的工具箱、胶卷与放大镜",
    summary: "从审查代码到压缩视频，按任务挑选可以单独安装的技能。",
    heading: "从手上的任务挑一项技能",
    steps: [
      [
        "复查修复",
        "用 review-changes 对照原问题，检查修复本身和新增改动。明确范围是 PR、分支还是当前工作区。",
      ],
      [
        "控制视频体积",
        "用 video-compress 设置目标体积或画质。保留原片，用 ffprobe 核对成片参数，再检查字幕和画面。",
      ],
      [
        "按需安装",
        "先读对应技能的说明、依赖和脚本，再按使用的客户端选择安装位置。给一个项目使用时优先考虑项目内安装。",
      ],
    ],
    links: [
      ["中文技能目录", "README.zh-CN.md"],
      ["单独安装", "docs/install.zh-CN.md"],
    ],
    article: "skills",
  },
].map((p) => {
  const repoName = p.repoName ?? p.slug;
  const labels={overview:"使用概览",handoff:"交接指南",privacy:"隐私政策",guide:"使用指南",reference:"命令与配置参考",example:"配置示例",install:"单独安装"};
  const documents=Object.entries(catalog[repoName].manuals).map(([id,source])=>({
    ...source,label:labels[id],url:'/docs/'+p.slug+'/'+(id==='overview'?'':id+'/')
  }));
  const repo = "https://github.com/forsakesoul/" + repoName;
  return {
    ...p,
    ...catalog[repoName],
    ...history[repoName],
    download: catalog[repoName].files ? "/downloads/#" + p.slug : null,
    repo,
    domain: "https://" + p.slug + ".forsakesoul.cc/",
    documents,
    guides: p.links.map(([label, path]) => {
      const [file,hash]=path.replace(/^@/,'docs/').split('#');
      const doc=documents.find(d=>d.file===file);
      if(!doc)throw Error('Missing manual '+file);
      return {label,href:doc.url+(hash?'#'+hash:'')};
    }),
  };
});
