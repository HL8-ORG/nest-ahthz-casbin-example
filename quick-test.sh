#!/bin/bash

# 快速测试脚本 - 用于诊断 JWT 认证问题

BASE_URL="http://localhost:3000"

echo "========================================="
echo "JWT 认证诊断测试"
echo "========================================="
echo ""

echo "1. 测试登录接口..."
LOGIN_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST ${BASE_URL}/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "root", "password": "password"}')

HTTP_CODE=$(echo "$LOGIN_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
BODY=$(echo "$LOGIN_RESPONSE" | sed '/HTTP_CODE/d')

echo "HTTP 状态码: $HTTP_CODE"
echo "响应内容:"
echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
echo ""

if [ "$HTTP_CODE" != "200" ]; then
  echo "❌ 登录失败！请检查："
  echo "   - 数据库是否已初始化（运行 npm run seed:run）"
  echo "   - 用户名和密码是否正确"
  exit 1
fi

# 提取 token
TOKEN=$(echo "$BODY" | jq -r '.accessToken' 2>/dev/null)

if [ "$TOKEN" == "null" ] || [ -z "$TOKEN" ]; then
  echo "❌ 无法从响应中提取 token"
  exit 1
fi

echo "✅ Token 获取成功"
echo "Token 预览: ${TOKEN:0:50}..."
echo ""

echo "2. 测试获取当前用户信息（/users/me）..."
echo "请求头: Authorization: Bearer ${TOKEN:0:20}..."
echo ""

ME_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X GET ${BASE_URL}/users/me \
  -H "Authorization: Bearer $TOKEN")

ME_HTTP_CODE=$(echo "$ME_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
ME_BODY=$(echo "$ME_RESPONSE" | sed '/HTTP_CODE/d')

echo "HTTP 状态码: $ME_HTTP_CODE"
echo "响应内容:"
echo "$ME_BODY" | jq '.' 2>/dev/null || echo "$ME_BODY"
echo ""

if [ "$ME_HTTP_CODE" == "200" ]; then
  echo "✅ /users/me 测试成功"
else
  echo "❌ /users/me 测试失败"
  echo "可能的原因："
  echo "   - Token 格式不正确"
  echo "   - Token 已过期"
  echo "   - JWT 密钥不匹配"
fi
echo ""

echo "3. 测试获取所有用户（/users）..."
USERS_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X GET ${BASE_URL}/users \
  -H "Authorization: Bearer $TOKEN")

USERS_HTTP_CODE=$(echo "$USERS_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
USERS_BODY=$(echo "$USERS_RESPONSE" | sed '/HTTP_CODE/d')

echo "HTTP 状态码: $USERS_HTTP_CODE"
echo "响应内容:"
echo "$USERS_BODY" | jq '.' 2>/dev/null || echo "$USERS_BODY"
echo ""

if [ "$USERS_HTTP_CODE" == "200" ]; then
  echo "✅ /users 测试成功"
else
  echo "❌ /users 测试失败"
  echo "可能的原因："
  echo "   - 用户没有权限（需要 read:any 权限）"
  echo "   - Casbin 策略未正确配置"
fi
echo ""

echo "========================================="
echo "测试完成"
echo "========================================="

