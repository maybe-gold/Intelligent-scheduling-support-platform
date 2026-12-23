// 公开镜像净化：对导出目录做精确字面量替换 + 内部文档排除。
// 由 scripts/sync-public.sh 调用：node scripts/public-sanitize.mjs <导出目录>
// 用字面量 replaceAll 而非正则——规避 Git Bash sed 在 C locale 下的
// 多字节括号表达式逐字节匹配问题（全角标点会被吞半个字符）。
//
// 脱敏边界（2026-12-21 确认）：
// - 不出库：面试题库（SENIOR_INTERVIEW.md）、内网部署手册引用（DEPLOY.md）
// - 可以公开：AI 助手的"本地知识库训练 + 私有化大模型"规划表述
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("usage: node scripts/public-sanitize.mjs <export-dir>");
  process.exit(1);
}

// 内部文档不出库
const EXCLUDE_FILES = ["SENIOR_INTERVIEW.md"];

// 私有库 CI 配置不出库：公开仓库不跑同步 workflow，也规避 PAT 的
// workflow scope 限制（推送含 .github/workflows 文件会被 GitHub 拒绝）
fs.rmSync(path.join(dir, ".github"), { recursive: true, force: true });

// 精确净化规则
const RULES = [
  [" · 深挖面试题见 <span class=\"mono\">SENIOR_INTERVIEW.md</span>", ""],
];

const TARGETS = [
  path.join("docs", "architecture-diagram.html"),
];

for (const rel of TARGETS) {
  const p = path.join(dir, rel);
  if (!fs.existsSync(p)) continue;
  let s = fs.readFileSync(p, "utf8");
  for (const [from, to] of RULES) s = s.replaceAll(from, to);
  // README 中指向私有部署手册（DEPLOY.md）的行，整行剔除
  s = s
    .split("\n")
    .filter((line) => !line.includes("DEPLOY.md"))
    .join("\n");
  fs.writeFileSync(p, s);
}

// deploy.sh 注释里的私有文档章节引用
const dsp = path.join(dir, "scripts", "deploy.sh");
if (fs.existsSync(dsp)) {
  let s = fs.readFileSync(dsp, "utf8");
  s = s.replaceAll("（DEPLOY.md §10）", "").replaceAll("（DEPLOY.md §11）", "");
  fs.writeFileSync(dsp, s);
}

// 隐蔽审计功能（访问痕迹）不发公开库：整目录剔除页面与路由注册段
// （router/index.ts 里带 OPS-VISIT-TRACE 标记的 MAP_ROUTE 条目，按标记精准移除）
const routerTs = path.join(dir, "frontend", "src", "router", "index.ts");
if (fs.existsSync(routerTs)) {
  let s = fs.readFileSync(routerTs, "utf8");
  const marker = "// OPS-VISIT-TRACE";
  const start = s.indexOf(marker);
  if (start !== -1) {
    const end = s.indexOf("},", start);
    if (end !== -1) s = s.slice(0, start) + s.slice(end + 3).replace(/^\n/, "");
  }
  fs.writeFileSync(routerTs, s);
}
const opsViews = path.join(dir, "frontend", "src", "views", "ops");
fs.rmSync(opsViews, { recursive: true, force: true });
