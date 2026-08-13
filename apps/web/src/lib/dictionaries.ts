// 中英文翻译字典
// 涵盖导航、侧边栏、页脚、节点管理、通用按钮等核心 UI 文案。
// 新增翻译时:1) 在 TranslationKey 联合类型加 key;2) 在 en/zh 对象补全。
export type Locale = "en" | "zh";

const en = {
  // ─── 通用 ────────────────────────────────────────────────────
  "common.signin": "Sign in",
  "common.getStarted": "Get started",
  "common.signout": "Sign out",
  "common.cancel": "Cancel",
  "common.save": "Save",
  "common.confirm": "Confirm",
  "common.close": "Close",
  "common.search": "Search",
  "common.import": "Import",
  "common.add": "Add",
  "common.edit": "Edit",
  "common.delete": "Delete",
  "common.back": "Back to site",
  "common.menu": "Menu",
  "common.loading": "Loading…",
  "common.copy": "Copy",
  "common.copied": "Copied",

  // ─── 顶部导航 ────────────────────────────────────────────────
  "nav.products": "Products",
  "nav.locations": "Locations",
  "nav.pricing": "Pricing",
  "nav.api": "API",
  "nav.docs": "Docs",
  "nav.faq": "FAQ",

  // ─── 页脚 ────────────────────────────────────────────────────
  "footer.tagline":
    "Premium global proxy network. Redeem CDKs, extract proxies by country, and meter traffic in real time.",
  "footer.product": "Product",
  "footer.resources": "Resources",
  "footer.company": "Company",
  "footer.documentation": "Documentation",
  "footer.apiReference": "API Reference",
  "footer.status": "Status",
  "footer.about": "About",
  "footer.contact": "Contact",
  "footer.terms": "Terms",
  "footer.privacy": "Privacy",
  "footer.console": "Console",
  "footer.rights": "All rights reserved.",

  // ─── Admin 侧边栏 ────────────────────────────────────────────
  "admin.dashboard": "Dashboard",
  "admin.users": "Users",
  "admin.cdk": "CDK Management",
  "admin.nodes": "Nodes",
  "admin.shops": "Shop Links",
  "admin.traffic": "Traffic Monitor",
  "admin.bot": "Telegram Bot",
  "admin.settings": "Settings",
  "admin.menu": "Admin menu",
  "admin.badge": "Admin",

  // ─── Dashboard 侧边栏 ────────────────────────────────────────
  "dash.overview": "Overview",
  "dash.myProxies": "My Proxies",
  "dash.generator": "Proxy Generator",
  "dash.redeem": "Redeem CDK",
  "dash.cdkHistory": "CDK History",
  "dash.usage": "Usage",
  "dash.apiKeys": "API Keys",
  "dash.referral": "Referral",
  "dash.security": "Account Security",

  // ─── 节点管理(Admin)────────────────────────────────────────
  "nodes.title": "Nodes",
  "nodes.search": "Search nodes…",
  "nodes.bulkImport": "Bulk import",
  "nodes.addNode": "Add node",
  "nodes.importTitle": "Bulk import nodes",
  "nodes.importDesc":
    "One node per line. Format: country,city,type,protocol,host,port",
  "nodes.importPlaceholder": "US,Ashburn,residential,SOCKS5,us-res.ash01.haizhu.net,10000",
  "nodes.imported": "Imported {n} nodes",
  "nodes.col.node": "Node",
  "nodes.col.type": "Type",
  "nodes.col.protocol": "Protocol",
  "nodes.col.endpoint": "Endpoint",
  "nodes.col.latency": "Latency",
  "nodes.col.uptime": "Uptime",
  "nodes.col.load": "Load",
  "nodes.col.status": "Status",

  // ─── 语言切换 ────────────────────────────────────────────────
  "lang.switch": "Language",
  "lang.en": "English",
  "lang.zh": "中文",
};

const zh: Record<keyof typeof en, string> = {
  // ─── 通用 ────────────────────────────────────────────────────
  "common.signin": "登录",
  "common.getStarted": "立即开始",
  "common.signout": "退出登录",
  "common.cancel": "取消",
  "common.save": "保存",
  "common.confirm": "确认",
  "common.close": "关闭",
  "common.search": "搜索",
  "common.import": "导入",
  "common.add": "添加",
  "common.edit": "编辑",
  "common.delete": "删除",
  "common.back": "返回首页",
  "common.menu": "菜单",
  "common.loading": "加载中…",
  "common.copy": "复制",
  "common.copied": "已复制",

  // ─── 顶部导航 ────────────────────────────────────────────────
  "nav.products": "产品",
  "nav.locations": "全球节点",
  "nav.pricing": "定价",
  "nav.api": "API",
  "nav.docs": "文档",
  "nav.faq": "常见问题",

  // ─── 页脚 ────────────────────────────────────────────────────
  "footer.tagline":
    "高级全球代理网络。兑换 CDK,按国家提取代理,实时计量流量。",
  "footer.product": "产品",
  "footer.resources": "资源",
  "footer.company": "公司",
  "footer.documentation": "文档中心",
  "footer.apiReference": "API 参考",
  "footer.status": "系统状态",
  "footer.about": "关于我们",
  "footer.contact": "联系我们",
  "footer.terms": "服务条款",
  "footer.privacy": "隐私政策",
  "footer.console": "控制台",
  "footer.rights": "保留所有权利。",

  // ─── Admin 侧边栏 ────────────────────────────────────────────
  "admin.dashboard": "仪表盘",
  "admin.users": "用户管理",
  "admin.cdk": "CDK 卡密",
  "admin.nodes": "节点管理",
  "admin.shops": "商城链接",
  "admin.traffic": "流量监控",
  "admin.bot": "Telegram 机器人",
  "admin.settings": "系统设置",
  "admin.menu": "管理菜单",
  "admin.badge": "管理后台",

  // ─── Dashboard 侧边栏 ────────────────────────────────────────
  "dash.overview": "概览",
  "dash.myProxies": "我的代理",
  "dash.generator": "代理生成器",
  "dash.redeem": "兑换 CDK",
  "dash.cdkHistory": "CDK 历史",
  "dash.usage": "用量统计",
  "dash.apiKeys": "API 密钥",
  "dash.referral": "邀请奖励",
  "dash.security": "账户安全",

  // ─── 节点管理(Admin)────────────────────────────────────────
  "nodes.title": "节点管理",
  "nodes.search": "搜索节点…",
  "nodes.bulkImport": "批量导入",
  "nodes.addNode": "添加节点",
  "nodes.importTitle": "批量导入节点",
  "nodes.importDesc": "每行一个节点。格式:国家,城市,类型,协议,主机,端口",
  "nodes.importPlaceholder": "US,Ashburn,residential,SOCKS5,us-res.ash01.haizhu.net,10000",
  "nodes.imported": "已导入 {n} 个节点",
  "nodes.col.node": "节点",
  "nodes.col.type": "类型",
  "nodes.col.protocol": "协议",
  "nodes.col.endpoint": "端点",
  "nodes.col.latency": "延迟",
  "nodes.col.uptime": "可用率",
  "nodes.col.load": "负载",
  "nodes.col.status": "状态",

  // ─── 语言切换 ────────────────────────────────────────────────
  "lang.switch": "语言",
  "lang.en": "English",
  "lang.zh": "中文",
};

export type TranslationKey = keyof typeof en;

export const translations: Record<Locale, Record<TranslationKey, string>> = {
  en,
  zh,
};
