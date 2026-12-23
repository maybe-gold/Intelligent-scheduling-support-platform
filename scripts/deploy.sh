#!/usr/bin/env bash
# push 自动部署脚本——GitHub Actions 通过受限 SSH 密钥触发，
# 内容 = 手动更新步骤的自动化：git pull → 按需重建 → 健康检查
set -euo pipefail

REPO_DIR="/opt/smartport/smart-port-dispatch"
LOG_FILE="/opt/smartport/deploy.log"
LOCK_DIR="/tmp/smartport-deploy.lock"

# 输出同时进日志文件和 stdout（stdout 回传到 GitHub Actions 的运行日志，方便在网页上看）
exec > >(tee -a "$LOG_FILE") 2>&1
echo "=== [deploy $(date '+%F %T')] start ==="

# 单实例锁：上一轮还没跑完时直接跳过（Actions 的 concurrency 也挡了一层）
if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  echo "another deploy is running, skip"
  exit 0
fi
trap 'rmdir "$LOCK_DIR"' EXIT

cd "$REPO_DIR"

OLD_HEAD=$(git rev-parse --short HEAD)
# 国内云服务器访问 github.com 偶发 Connection reset / 长时间无响应——
# 单次尝试会把整个部署打成红标，失败自动重试 3 次（间隔 5s）
PULL_OK=0
for i in 1 2 3; do
  # http.lowSpeedLimit/lowSpeedTime：20 秒内传输速率低于 1KB/s 即判定失败——
  # 否则对黑洞连接 git 会挂住几十分钟（实战见过 32 分钟），白白拖垮整轮部署
  if git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=20 pull --ff-only origin main; then PULL_OK=1; break; fi
  echo "git pull attempt $i failed, retry in 5s..."
  sleep 5
done
if [ "$PULL_OK" != 1 ]; then
  echo "!!! git pull failed after 3 attempts — GitHub 网络不通，稍后由下一轮轮询自动重试"
  exit 1
fi
# --ff-only 只接受快进合并：服务器本地若有意外提交会明确报错，而不是悄悄产生合并提交
NEW_HEAD=$(git rev-parse --short HEAD)
if [ "$OLD_HEAD" = "$NEW_HEAD" ]; then
  echo "no new commits ($NEW_HEAD), nothing to do"
  exit 0
fi
echo "updated: $OLD_HEAD -> $NEW_HEAD"

CHANGED=$(git diff --name-only "$OLD_HEAD" "$NEW_HEAD")

# 数据库增量补丁：幂等（重复执行安全）。backend/ 或 sql/ 有变动时、在 pm2 reload
# 之前应用——保证新代码依赖的表（sys_message / twin_scene / 菜单 72-74）已就绪，
# 否则新接口全 500。新增增量补丁时在此清单按序追加。
if grep -qE '^(backend|sql)/' <<<"$CHANGED"; then
  echo "db patches: applying incremental sql"
  for PATCH in sql/04_twin_scene.sql sql/05_system_menus.sql sql/06_messages.sql sql/07_visit_log.sql; do
    (cd backend && node scripts/apply-sql.mjs "$PATCH")
  done
fi

# 后端：backend/ 有改动才装依赖 + 重启（reload 平滑重启，进程收尾完再切新代码）
if grep -q '^backend/' <<<"$CHANGED"; then
  echo "backend changed: npm ci + pm2 reload"
  (cd backend && npm ci --omit=dev)
  pm2 reload smartport-backend --update-env
else
  echo "backend unchanged, skip restart"
fi

# 前端：frontend/ 有改动才构建（构建约 1-3 分钟，只改文档的推送能省掉大半时间）
if grep -qE '^frontend/' <<<"$CHANGED"; then
  echo "frontend changed: pnpm install + build"
  (cd frontend && pnpm install --frozen-lockfile && pnpm run build)
else
  echo "frontend unchanged, skip build"
fi

# 健康检查：失败则以非 0 退出，GitHub Actions 上直接标红
sleep 2
if curl -sf http://127.0.0.1:8788/health > /dev/null; then
  echo "=== [deploy] OK ($NEW_HEAD) ==="
else
  echo "!!! backend health check FAILED — 服务器上执行 pm2 logs smartport-backend 查看报错"
  exit 1
fi
