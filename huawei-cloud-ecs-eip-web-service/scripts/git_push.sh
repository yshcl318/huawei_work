#!/bin/bash
# ============================================================
# GitCode 代码提交脚本
# 功能：创建 GitCode 仓库 → git init → commit → push
# 用法：bash git_push.sh <repo_name> <gitcode_token> [work_dir]
# ============================================================

set -e

REPO_NAME="${1:-iac-ecs-eip-web}"
GITCODE_TOKEN="${2:?Error: GITCODE_TOKEN is required}"
WORK_DIR="${3:-.}"

cd "$WORK_DIR"

echo "=== Step 1: 创建 GitCode 仓库 ==="
RESPONSE=$(curl -s -X POST "https://gitcode.com/api/v5/user/repos" \
  -H "Content-Type: application/json" \
  -H "Authorization: token ${GITCODE_TOKEN}" \
  -d "{
    \"name\": \"${REPO_NAME}\",
    \"description\": \"IaC ECS EIP Web Service - Terraform\",
    \"private\": true,
    \"auto_init\": false
  }")

REPO_URL=$(echo "$RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('clone_url',''))" 2>/dev/null || echo "")

if [ -z "$REPO_URL" ] || [ "$REPO_URL" = "None" ]; then
  echo "❌ 创建仓库失败，请检查 GITCODE_TOKEN 是否有效"
  echo "API 返回: $RESPONSE"
  exit 1
fi

echo "✅ 仓库创建成功: $REPO_URL"

echo ""
echo "=== Step 2: 初始化 Git 并提交代码 ==="
git init
git config user.email "iac-agent@example.com"
git config user.name "IaC Agent"
git add -A
git commit -m "feat: IaC ECS EIP Web Service Terraform 配置

- VPC + 子网 + 安全组(80端口)
- ECS (s6.small.1) + user_data 自动部署 Nginx
- EIP 弹性公网IP + 绑定到 ECS
- terraform plan 验证通过"

echo ""
echo "=== Step 3: 推送到 GitCode ==="
git remote add origin "$REPO_URL"
git push -u origin master 2>/dev/null || git push -u origin main 2>/dev/null

echo ""
echo "✅ 代码已提交到: $REPO_URL"
echo "   仓库地址: https://gitcode.com/${REPO_URL#https://gitcode.com/}"
