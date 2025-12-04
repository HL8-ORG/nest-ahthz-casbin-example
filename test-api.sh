#!/bin/bash

# API 测试脚本
# 用于测试登录和获取用户列表功能

BASE_URL="http://localhost:3000"

echo "=== 测试登录接口 ==="
LOGIN_RESPONSE=$(curl -s -X POST ${BASE_URL}/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "root", "password": "password"}')

echo "登录响应:"
echo $LOGIN_RESPONSE | jq '.'

# 提取 token
TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.accessToken')

if [ "$TOKEN" == "null" ] || [ -z "$TOKEN" ]; then
  echo "❌ 登录失败，无法获取 token"
  exit 1
fi

echo ""
echo "获取到的 Token: ${TOKEN:0:50}..."
echo ""

echo "=== 测试获取当前用户信息 ==="
curl -s -X GET ${BASE_URL}/users/me \
  -H "Authorization: Bearer $TOKEN" | jq '.'

echo ""
echo "=== 测试获取所有用户 ==="
curl -s -X GET ${BASE_URL}/users \
  -H "Authorization: Bearer $TOKEN" | jq '.'

echo ""
echo "✅ 测试完成"

