#!/usr/bin/env bash
# 净化快照同步：把当前 HEAD 导出为脱敏快照，追加推送到公开镜像仓库。
# 用法：bash scripts/sync-public.sh        （SYNC_DRY_RUN=1 只导出不推送）
#
# 设计：
# - git archive 只导出"被追踪"的文件 → .env / 日志 / 运行数据等未跟踪与
#   忽略内容天然不带，无需额外过滤
# - 排除私有运维信息：README 中引用的内网部署手册行（DEPLOY.md 不在公开库）
# - 公开仓库采用"链式快照"：每次同步在公开库 main 之上追加一条带日期的
#   快照提交，不携带私有仓库的任何历史（机制上杜绝未来意外泄漏）
# - 对象哈希自动适配：先按标准 SHA-1 推送；若公开仓库建成了 SHA-256 格式
#   （GitHub 建仓可选）自动换 SHA-256 重推
# - 失败不抛出：由 deploy.sh 以 warn 调用，镜像同步失败不影响正式部署
set -euo pipefail

PUBLIC_REPO_URL="https://github.com/maybe-gold/Intelligent-scheduling-support-platform.git"
# Actions / 本地环境提供 MIRROR_PAT 时注入凭证；
# 服务器场景走已配置的 credential store，无需此项
if [ -n "${MIRROR_PAT:-}" ]; then
  PUBLIC_REPO_URL="https://x-access-token:${MIRROR_PAT}@github.com/maybe-gold/Intelligent-scheduling-support-platform.git"
fi
DRY_RUN="${SYNC_DRY_RUN:-0}"

SRC_SHA=$(git rev-parse HEAD)
SRC_SHORT=$(git rev-parse --short HEAD)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "[public-mirror] source: ${SRC_SHORT}"
REPO_DIR=$(git rev-parse --show-toplevel)

# 1. 导出 HEAD 的全部追踪文件（不含 .env / 日志 / 数据目录等未跟踪内容）
git archive HEAD | tar -x -C "$TMP"

# 2. 净化：node 字面量替换（公开版受众 = HR 与客户）
#    a. 内部文档不出库：面试题库（SENIOR_INTERVIEW.md）
#    b. 剔除指向私有文档（DEPLOY.md / SENIOR_INTERVIEW.md）的引用
#    注：AI 助手的"本地知识库训练 + 私有化大模型"规划可以公开，不脱敏
node "$REPO_DIR/scripts/public-sanitize.mjs" "$TMP"

# 3. 导出目录构建 git 索引
cd "$TMP"
git init -q --object-format=sha1
git -c core.autocrlf=false add -A

# 4. 泄漏体检（dry-run 与真实推送都必须通过）：
#    服务器 IP / 运维文档引用 / 有值密钥 / 面试材料
#    （env.example 的空占位不算；本脚本自身含模式字面量，已排除；
#     AI 助手的"本地知识库训练 + 私有化大模型"规划已确认可公开，不再列入）
LEAKS=$(git grep -lI -E "81\.71\.127\.241|DEPLOY\.md|JENKINS\.md|VITE_TIANDITU_KEY=[0-9a-f]{20,}|BEGIN (RSA |EC )?PRIVATE KEY|SENIOR_INTERVIEW\.md|面试题库" \
  -- . ':(exclude)scripts/sync-public.sh' ':(exclude)scripts/public-sanitize.mjs' 2>/dev/null || true)
if [ -n "$LEAKS" ]; then
  echo "✗ [public-mirror] 发现疑似敏感内容，已终止同步："
  echo "$LEAKS" | sed 's/^/    /'
  exit 1
fi

if [ "$DRY_RUN" = "1" ]; then
  echo "[public-mirror] DRY RUN — 不推送。快照统计："
  echo "  文件数: $(git diff --cached --name-only | wc -l)"
  echo "  ✓ 泄漏体检通过（未发现服务器 IP / 运维手册引用 / 有值密钥）"
  exit 0
fi

# 4. 推送：先按 SHA-1，哈希不匹配（公开仓库建成 SHA-256）自动换 SHA-256
PUSH_ERR=""
for FMT in sha1 sha256; do
  rm -rf .git
  git init -q --object-format="$FMT" 2>/dev/null
  git -c core.autocrlf=false add -A
  TREE=$(git write-tree)
  PARENT=""
  # github.com 直连偶发抖动 → 取父提交失败重试 2 次（取不到则作为根快照）
  git remote add origin "$PUBLIC_REPO_URL"
  for i in 1 2; do
    if git fetch -q --depth=1 origin main 2>/dev/null; then
      PARENT=$(git rev-parse FETCH_HEAD 2>/dev/null || echo "")
      break
    fi
    sleep 4
  done
  COMMIT_ID=$(git -c user.name="maybe-gold" -c user.email="maybe-gold@users.noreply.github.com" \
    commit-tree "$TREE" ${PARENT:+-p "$PARENT"} \
    -m "snapshot: sync from private repo (source ${SRC_SHORT}, $(date '+%F %T'))")
  if PUSH_ERR=$(git push --force origin "$COMMIT_ID:refs/heads/main" 2>&1); then
    echo "[public-mirror] OK — 快照已推送到公开仓库（${FMT}，$(git diff --cached --name-only 2>/dev/null | wc -l) 文件）"
    exit 0
  fi
  if [[ "$PUSH_ERR" != *"hash algorithm"* ]]; then
    echo "!!! [public-mirror] push failed — 不影响正式部署。错误："
    echo "$PUSH_ERR" | head -5
    exit 1
  fi
  echo "[public-mirror] 远端为 ${FMT^^} 之外的格式，换用 $( [ "$FMT" = "sha1" ] && echo sha256 || echo sha1 ) 重试..."
done

echo "!!! [public-mirror] 两种哈希格式均推送失败 — 不影响正式部署。最后错误："
echo "$PUSH_ERR" | head -5
exit 1
