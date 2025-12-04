# 测试账号说明

本文档列出了项目中用于开发和测试的默认账号信息。

## 默认测试用户

所有测试用户的密码都是：**`password`**

| 用户名 | 密码 | 角色 | 权限说明 |
|--------|------|------|----------|
| `root` | `password` | superuser | 超级用户，拥有所有权限 |
| `alice` | `password` | superuser | 超级用户，拥有所有权限 |
| `bob` | `password` | guest | 访客角色，只能读取自己的用户信息 |
| `tom` | `password` | manager | 管理员角色，可以读取用户角色信息 |

## 角色权限说明

### superuser（超级用户）
- 拥有所有权限：
  - `user:read:any` - 读取任何用户信息
  - `user:read:own` - 读取自己的用户信息
  - `user_roles:read:any` - 读取任何用户的角色
  - `user_permissions:read:any` - 读取任何用户的权限
  - `role:read:any` - 读取任何角色信息
  - `role_permissions:read:any` - 读取任何角色的权限

### manager（管理员）
- `user_roles:read:any` - 读取任何用户的角色

### guest（访客）
- `user:read:own` - 只能读取自己的用户信息

## 使用说明

1. **登录测试**：
   ```bash
   curl -X POST http://localhost:3000/auth/login \
     -H "Content-Type: application/json" \
     -d '{"username": "root", "password": "password"}'
   ```

2. **注册新用户**：
   ```bash
   curl -X POST http://localhost:3000/auth/register \
     -H "Content-Type: application/json" \
     -d '{"username": "newuser", "password": "newpassword"}'
   ```

## 注意事项

⚠️ **重要**：这些测试账号仅用于开发和测试环境，**切勿在生产环境使用默认密码**！

生产环境部署前，请确保：
1. 修改所有默认账号的密码
2. 删除或禁用测试账号
3. 使用强密码策略
4. 启用多因素认证（如适用）

