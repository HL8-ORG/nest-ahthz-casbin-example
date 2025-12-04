# 401 Unauthorized 错误调试指南

## 问题症状

访问受保护的端点（如 `/users`）时返回 401 Unauthorized 错误。

## 常见原因

### 1. 没有传递 Authorization Header

**错误示例：**
```bash
curl -X GET http://localhost:3000/users
```

**正确做法：**
```bash
# 先登录获取 token
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "root", "password": "password"}' | jq -r '.accessToken')

# 使用 token 访问受保护的端点
curl -X GET http://localhost:3000/users \
  -H "Authorization: Bearer $TOKEN"
```

### 2. Authorization Header 格式错误

**错误格式：**
- `Authorization: token` ❌
- `Authorization: Bearer token`（缺少空格）❌
- `Authorization: bearer TOKEN`（bearer 小写）❌

**正确格式：**
- `Authorization: Bearer <your-token>` ✅

### 3. Token 已过期

JWT token 默认有效期为 1 小时。如果 token 过期，需要重新登录获取新 token。

### 4. Token 无效或损坏

确保从登录响应中完整复制 token，不要截断或修改。

## 调试步骤

### 步骤 1: 验证登录功能

```bash
# 测试登录
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "root", "password": "password"}'
```

**预期响应：**
```json
{
  "userId": "...",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### 步骤 2: 保存 Token

```bash
# 保存 token 到变量
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "root", "password": "password"}' | jq -r '.accessToken')

# 验证 token 已保存
echo "Token: ${TOKEN:0:50}..."
```

### 步骤 3: 使用 Token 访问受保护端点

```bash
# 测试获取当前用户信息（只需要认证，不需要特殊权限）
curl -X GET http://localhost:3000/users/me \
  -H "Authorization: Bearer $TOKEN"

# 测试获取所有用户（需要认证和权限）
curl -X GET http://localhost:3000/users \
  -H "Authorization: Bearer $TOKEN"
```

### 步骤 4: 查看应用日志

应用现在会在控制台输出详细的调试信息：

- **请求日志**：显示请求路径和 Authorization header 是否存在
- **JWT 验证日志**：显示 token payload 和验证结果

查看日志可以帮助定位问题：
- 如果看到 "Authorization: Missing"，说明请求头没有正确传递
- 如果看到 "Invalid token payload"，说明 token 格式有问题
- 如果看到 "User not found with id: ..."，说明用户不存在于数据库中

## 使用测试脚本

项目包含一个测试脚本，可以自动测试整个流程：

```bash
./test-api.sh
```

这个脚本会：
1. 自动登录获取 token
2. 使用 token 测试各个端点
3. 显示详细的响应信息

## 检查数据库

如果用户验证失败，确保数据库已正确初始化：

```bash
# 检查数据库连接
npm run schema:create -- --dump

# 重新运行种子脚本
npm run seed:run -- --config=./mikro-orm.config.ts
```

## 使用 Swagger UI 测试

1. 访问 http://localhost:3000/api
2. 找到 `/auth/login` 接口
3. 点击 "Try it out"
4. 输入用户名和密码（例如：`root` / `password`）
5. 点击 "Execute"
6. 复制返回的 `accessToken`
7. 点击页面右上角的 "Authorize" 按钮
8. 在 "Value" 输入框中输入：`Bearer <your-token>`
9. 点击 "Authorize"
10. 现在可以测试其他受保护的接口了

## 常见错误消息

| 错误消息 | 原因 | 解决方法 |
|---------|------|---------|
| `Unauthorized` | 没有传递 token 或 token 无效 | 确保传递正确的 Authorization header |
| `Invalid token payload` | Token 格式错误 | 重新登录获取新 token |
| `User not found with id: ...` | 用户不存在 | 运行种子脚本初始化数据 |
| `jwt expired` | Token 已过期 | 重新登录获取新 token |
| `jwt malformed` | Token 格式错误 | 确保完整复制 token，不要截断 |

## 验证 Token 内容（可选）

如果你想查看 token 的内容（不包含签名），可以使用在线工具或命令行：

```bash
# 使用 jq 和 base64 解码 token payload（仅用于调试）
TOKEN="your-token-here"
echo $TOKEN | cut -d. -f2 | base64 -d 2>/dev/null | jq '.'
```

**注意**：这只是查看 token 内容，不能用于验证 token 的有效性。

