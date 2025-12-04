# 权限管理系统文档

## 目录

1. [系统概述](#系统概述)
2. [架构设计](#架构设计)
3. [核心概念](#核心概念)
4. [Casbin 模型与策略](#casbin-模型与策略)
5. [数据库设计](#数据库设计)
6. [权限管理流程](#权限管理流程)
7. [建立权限系统的工作流程](#建立权限系统的工作流程)
8. [使用示例](#使用示例)
9. [最佳实践](#最佳实践)

---

## 系统概述

本系统采用 **RBAC（基于角色的访问控制）** 模型，结合 **Casbin** 策略引擎实现细粒度的权限控制。系统支持：

- ✅ 用户认证（JWT）
- ✅ 角色管理（Role）
- ✅ 权限管理（Permission）
- ✅ 用户-角色关联
- ✅ 角色-权限关联
- ✅ 基于 Casbin 的策略执行
- ✅ 数据库持久化策略存储

### 技术栈

- **认证**: NestJS + Passport + JWT
- **授权**: nest-authz + Casbin
- **数据库**: PostgreSQL + MikroORM
- **策略存储**: 数据库（通过 MikroORM Adapter）

---

## 架构设计

### 系统架构图

```
┌─────────────────────────────────────────────────────────────┐
│                     客户端请求                                │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│              NestJS 应用层                                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  控制器层     │  │   服务层      │  │   实体层      │      │
│  │ Controllers  │→ │  Services    │→ │  Entities    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│         │                 │                    │             │
│         └─────────────────┼────────────────────┘             │
│                           │                                   │
│                           ▼                                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │            nest-authz 授权模块                          │  │
│  │  ┌──────────────┐  ┌──────────────┐                   │  │
│  │  │ AuthZGuard   │  │ AuthZRBAC    │                   │  │
│  │  │              │  │ Service      │                   │  │
│  │  └──────────────┘  └──────────────┘                   │  │
│  └──────────────────────┬────────────────────────────────┘  │
│                           │                                   │
└───────────────────────────┼───────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│                    Casbin 策略引擎                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │  Model       │  │  Enforcer    │  │  Adapter      │    │
│  │ (model.conf) │  │              │  │ (Database)    │    │
│  └──────────────┘  └──────────────┘  └──────────────┘    │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                    PostgreSQL 数据库                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │  users   │  │  roles   │  │permissions│  │casbin_   │  │
│  │          │  │          │  │           │  │rule      │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### 数据流向

1. **请求到达** → 控制器接收 HTTP 请求
2. **JWT 认证** → `AuthGuard` 验证 JWT Token，提取用户信息
3. **权限检查** → `AuthZGuard` 调用 Casbin Enforcer 检查权限
4. **策略匹配** → Casbin 从数据库加载策略，匹配请求
5. **决策返回** → 允许或拒绝请求

---

## 核心概念

### 1. 用户（User）

系统中的实际使用者，通过用户名和密码进行认证。

**实体**: `User` (`src/entities/user.entity.ts`)
- `id`: UUID 主键
- `username`: 用户名（唯一）
- `password`: 加密后的密码
- `roles`: 关联的角色集合
- `isActive`: 是否激活

### 2. 角色（Role）

角色的集合，用于对用户进行分组。角色本身不直接拥有权限，而是通过 Casbin 策略定义权限。

**实体**: `Role` (`src/entities/role.entity.ts`)
- `id`: UUID 主键
- `name`: 角色名称（唯一，如 'superuser', 'manager', 'guest'）
- `description`: 角色描述
- `permissions`: 关联的权限集合（用于业务层面的权限管理）
- `isActive`: 是否激活

**注意**: 角色在 Casbin 中的权限通过策略规则（Policy）定义，而不是通过数据库关联。

### 3. 权限（Permission）

业务层面的权限定义，用于标识可操作的资源。

**实体**: `Permission` (`src/entities/permission.entity.ts`)
- `id`: UUID 主键
- `resource`: 资源标识符（业务概念，不是数据库表名）
- `action`: 操作类型（如 'read:any', 'read:own', 'write:any'）
- `description`: 权限描述

**Resource 说明**:
- `resource` 是业务层面的资源标识符，不是数据库表名
- 例如：`'user'` 表示用户资源组，`'user_roles'` 表示用户角色关联功能
- 与数据库表的对应关系：
  - `'user'` → `users` 表
  - `'role'` → `roles` 表
  - `'user_roles'` → 业务概念（涉及多个表）

### 4. Casbin 策略（Policy）

Casbin 策略定义了"谁（角色）对什么（资源）可以执行什么操作（动作）"。

**策略格式**: `p, <角色>, <资源>, <动作>`

**示例**:
```
p, superuser, user, read:any
p, manager, user_roles, read:any
p, guest, user, read:own
```

### 5. Casbin 角色定义（Role Definition）

定义用户与角色的关联关系。

**格式**: `g, <用户名>, <角色名>`

**示例**:
```
g, alice, superuser
g, bob, guest
g, tom, manager
```

### 6. Casbin 资源组（Resource Group）

定义资源与资源组的关联关系，用于资源层级管理。

**格式**: `g2, <具体资源>, <资源组>`

**示例**:
```
g2, users_list, user
g2, user_roles, user
g2, roles_list, role
```

---

## Casbin 模型与策略

### 模型定义（model.conf）

```conf
[request_definition]
r = sub, obj, act

[policy_definition]
p = sub, obj, act

[role_definition]
g = _, _
g2 = _, _

[policy_effect]
e = some(where (p.eft == allow))

[matchers]
m = g(r.sub, p.sub) && g2(r.obj, p.obj) && r.act == p.act || r.sub == "root"
```

#### 模型说明

1. **request_definition**: 请求格式
   - `r = sub, obj, act` → 主体（用户）、对象（资源）、动作（操作）

2. **policy_definition**: 策略格式
   - `p = sub, obj, act` → 角色、资源、动作

3. **role_definition**: 角色定义
   - `g = _, _` → 用户-角色关联（g: group）
   - `g2 = _, _` → 资源-资源组关联（g2: resource group）

4. **policy_effect**: 策略效果
   - `e = some(where (p.eft == allow))` → 只要有一条策略允许，就允许

5. **matchers**: 匹配规则
   - `g(r.sub, p.sub)` → 检查用户是否有指定角色
   - `g2(r.obj, p.obj)` → 检查资源是否属于指定资源组
   - `r.act == p.act` → 检查动作是否匹配
   - `r.sub == "root"` → root 用户拥有所有权限（超级管理员）

### 策略示例（policy.csv）

```csv
# 策略规则：角色对资源的操作权限
p, superuser, user, read:any
p, manager, user_roles, read:any
p, guest, user, read:own
p, root, user, read:any

# 用户-角色关联
g, alice, superuser
g, bob, guest
g, tom, manager

# 资源-资源组关联
g2, users_list, user
g2, user_roles, user
g2, user_permissions, user
g2, roles_list, role
g2, role_permissions, role
```

### 策略解析

#### 策略规则（p）

| 策略 | 含义 |
|------|------|
| `p, superuser, user, read:any` | superuser 角色可以对 user 资源执行 read:any 操作 |
| `p, manager, user_roles, read:any` | manager 角色可以对 user_roles 资源执行 read:any 操作 |
| `p, guest, user, read:own` | guest 角色只能对自己的 user 资源执行 read:own 操作 |

#### 角色定义（g）

| 规则 | 含义 |
|------|------|
| `g, alice, superuser` | 用户 alice 拥有 superuser 角色 |
| `g, bob, guest` | 用户 bob 拥有 guest 角色 |
| `g, tom, manager` | 用户 tom 拥有 manager 角色 |

#### 资源组定义（g2）

| 规则 | 含义 |
|------|------|
| `g2, users_list, user` | users_list 资源属于 user 资源组 |
| `g2, user_roles, user` | user_roles 资源属于 user 资源组 |
| `g2, roles_list, role` | roles_list 资源属于 role 资源组 |

### 权限检查流程

当用户 `alice` 请求访问 `user` 资源的 `read:any` 操作时：

1. **提取用户信息**: `r.sub = "alice"`
2. **查找角色**: `g("alice", "superuser")` → 找到，alice 有 superuser 角色
3. **查找资源组**: `g2("user", "user")` → 资源本身是资源组
4. **匹配策略**: `p("superuser", "user", "read:any")` → 找到匹配策略
5. **决策**: 允许访问 ✅

---

## 数据库设计

### 实体关系图

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│    User     │────────▶│  user_roles  │◀────────│    Role     │
│             │         │  (中间表)     │         │             │
└─────────────┘         └──────────────┘         └─────────────┘
                                                          │
                                                          │
                                                          ▼
                                                 ┌──────────────┐
                                                 │role_permissions│
                                                 │  (中间表)     │
                                                 └──────────────┘
                                                          │
                                                          │
                                                          ▼
                                                 ┌─────────────┐
                                                 │ Permission  │
                                                 │             │
                                                 └─────────────┘

┌─────────────┐
│ CasbinRule  │  (独立的策略存储表)
│             │
└─────────────┘
```

### 表结构

#### 1. users 表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| username | VARCHAR(50) | 用户名（唯一） |
| password | VARCHAR(255) | 加密后的密码 |
| is_active | BOOLEAN | 是否激活 |
| created_at | TIMESTAMP | 创建时间 |
| updated_at | TIMESTAMP | 更新时间 |

#### 2. roles 表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| name | VARCHAR(50) | 角色名称（唯一） |
| description | VARCHAR(200) | 角色描述 |
| is_active | BOOLEAN | 是否激活 |
| created_at | TIMESTAMP | 创建时间 |
| updated_at | TIMESTAMP | 更新时间 |

#### 3. permissions 表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| resource | VARCHAR(100) | 资源标识符 |
| action | VARCHAR(50) | 操作类型 |
| description | VARCHAR(200) | 权限描述 |
| created_at | TIMESTAMP | 创建时间 |
| updated_at | TIMESTAMP | 更新时间 |
| **唯一约束**: (resource, action) | | |

#### 4. user_roles 表（中间表）

| 字段 | 类型 | 说明 |
|------|------|------|
| user_id | UUID | 用户 ID（外键） |
| role_id | UUID | 角色 ID（外键） |

#### 5. role_permissions 表（中间表）

| 字段 | 类型 | 说明 |
|------|------|------|
| role_id | UUID | 角色 ID（外键） |
| permission_id | UUID | 权限 ID（外键） |

#### 6. casbin_rule 表

| 字段 | 类型 | 说明 |
|------|------|------|
| id | SERIAL | 主键（自增） |
| ptype | VARCHAR(255) | 策略类型（'p', 'g', 'g2'） |
| v0 | VARCHAR(255) | 第一个参数 |
| v1 | VARCHAR(255) | 第二个参数 |
| v2 | VARCHAR(255) | 第三个参数 |
| v3-v6 | VARCHAR(255) | 扩展参数（可选） |

**策略存储示例**:
- `ptype='p', v0='superuser', v1='user', v2='read:any'` → 策略规则
- `ptype='g', v0='alice', v1='superuser'` → 用户-角色关联
- `ptype='g2', v0='users_list', v1='user'` → 资源-资源组关联

---

## 权限管理流程

### 1. 用户认证流程

```
用户登录
    │
    ▼
输入用户名和密码
    │
    ▼
AuthService.validateUser()
    │
    ▼
验证用户名和密码
    │
    ▼
生成 JWT Token
    │
    ▼
返回 Token 给客户端
```

### 2. 权限检查流程

```
HTTP 请求到达
    │
    ▼
AuthGuard 验证 JWT Token
    │
    ▼
提取用户信息（username）
    │
    ▼
AuthZGuard 拦截请求
    │
    ▼
提取请求信息（resource, action）
    │
    ▼
调用 Casbin Enforcer.enforce(username, resource, action)
    │
    ▼
Casbin 从数据库加载策略
    │
    ▼
匹配策略规则
    │
    ├─ 匹配成功 → 允许访问 ✅
    │
    └─ 匹配失败 → 拒绝访问 ❌ (401 Unauthorized)
```

### 3. 角色分配流程

```
管理员创建用户
    │
    ▼
调用 RoleService.assignUser(username, roleName)
    │
    ▼
验证用户和角色是否存在
    │
    ▼
在数据库中建立 user_roles 关联
    │
    ▼
调用 AuthZRBACService.addRoleForUser(username, roleName)
    │
    ▼
在 Casbin 中添加策略: g, username, roleName
    │
    ▼
策略保存到 casbin_rule 表
```

### 4. 权限授予流程

```
管理员为角色授予权限
    │
    ▼
调用 RoleService.grantPermission(roleName, action, resource)
    │
    ▼
验证角色是否存在
    │
    ▼
调用 AuthZRBACService.addPermissionForUser(roleName, resource, action)
    │
    ▼
在 Casbin 中添加策略: p, roleName, resource, action
    │
    ▼
策略保存到 casbin_rule 表
```

---

## 建立权限系统的工作流程

### 阶段一：环境准备

#### 1.1 安装依赖

```bash
pnpm install @nestjs/passport passport passport-jwt @nestjs/jwt
pnpm install nest-authz casbin
pnpm install @mikro-orm/core @mikro-orm/nestjs @mikro-orm/postgresql
```

#### 1.2 配置环境变量

创建 `.env` 文件：

```env
# 数据库配置
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USERNAME=your_username
DATABASE_PASSWORD=your_password
DATABASE_NAME=your_database

# JWT 配置
JWT_SECRET=your_jwt_secret_key_min_32_chars
JWT_EXPIRES_IN=1h
JWT_REFRESH_SECRET=your_refresh_secret_key_min_32_chars
JWT_REFRESH_EXPIRES_IN=7d

# Casbin 配置
CASBIN_MODEL_PATH=model.conf
CASBIN_POLICY_PATH=policy.csv
```

### 阶段二：创建 Casbin 模型文件

#### 2.1 创建 model.conf

在项目根目录创建 `model.conf`：

```conf
[request_definition]
r = sub, obj, act

[policy_definition]
p = sub, obj, act

[role_definition]
g = _, _
g2 = _, _

[policy_effect]
e = some(where (p.eft == allow))

[matchers]
m = g(r.sub, p.sub) && g2(r.obj, p.obj) && r.act == p.act || r.sub == "root"
```

#### 2.2 创建初始策略文件（可选）

创建 `policy.csv` 作为初始策略模板：

```csv
p, superuser, user, read:any
p, manager, user_roles, read:any
p, guest, user, read:own
```

### 阶段三：创建数据库实体

#### 3.1 创建 User 实体

```typescript
// src/entities/user.entity.ts
@Entity({ tableName: 'users' })
export class User extends BaseEntity {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 50, unique: true })
  username!: string;

  @Property({ type: 'varchar', length: 255 })
  password!: string;

  @ManyToMany(() => Role, 'users')
  roles = new Collection<Role>(this);

  @Property({ type: 'boolean', default: true })
  isActive: boolean = true;
}
```

#### 3.2 创建 Role 实体

```typescript
// src/entities/role.entity.ts
@Entity({ tableName: 'roles' })
export class Role extends BaseEntity {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 50, unique: true })
  name!: string;

  @ManyToMany(() => Permission, undefined, {
    pivotTable: 'role_permissions',
  })
  permissions = new Collection<Permission>(this);
}
```

#### 3.3 创建 Permission 实体

```typescript
// src/entities/permission.entity.ts
@Entity({ tableName: 'permissions' })
@Unique({ properties: ['resource', 'action'] })
export class Permission extends BaseEntity {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 100 })
  resource!: string;

  @Property({ type: 'varchar', length: 50 })
  action!: string;
}
```

#### 3.4 创建 CasbinRule 实体

```typescript
// src/mikro-orm-adapter/casbin-rule.ts
@Entity({ tableName: 'casbin_rule' })
export class CasbinRule extends BaseEntity {
  @PrimaryKey()
  id: number;

  @Property({ nullable: true })
  ptype: string;

  @Property({ nullable: true })
  v0: string;

  @Property({ nullable: true })
  v1: string;

  // ... v2-v6
}
```

### 阶段四：配置 MikroORM

#### 4.1 更新 mikro-orm.config.ts

```typescript
export const getMikroOrmConfig = (configService: ConfigService) => ({
  driver: PostgreSqlDriver,
  entities: [User, Role, Permission, CasbinRule],
  // ... 其他配置
});
```

#### 4.2 创建数据库表

```bash
# 创建 Casbin 策略表
pnpm run create:casbin-table

# 运行数据库迁移
pnpm run migration:up
```

### 阶段五：配置 NestJS 模块

#### 5.1 配置 AuthZModule

```typescript
// src/app.module.ts
AuthZModule.register({
  imports: [ConfigModule],
  enforcerProvider: {
    provide: AUTHZ_ENFORCER,
    useFactory: async (configSrv: ConfigService, orm: MikroORM) => {
      const config = await configSrv.getAuthConfig();
      const adapter = await MikroORMAdapter.newAdapter({ connection: orm });
      const enforcer = await casbin.newEnforcer(config.model, adapter);
      return enforcer;
    },
    inject: [ConfigService, MikroORM],
  },
  usernameFromContext: (ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user && request.user.username;
  },
}),
```

### 阶段六：创建服务层

#### 6.1 实现 UserService

```typescript
// src/services/user.service.ts
@Injectable()
export class UserService implements CoreRBACUser {
  constructor(
    private readonly userRepository: EntityRepository<User>,
    private readonly authzSrv: AuthZRBACService,
  ) {}

  async assignUser(user: string, role: string): Promise<boolean> {
    // 1. 验证用户和角色存在
    // 2. 在数据库中建立关联
    // 3. 调用 authzSrv.addRoleForUser(user, role)
    return await this.authzSrv.addRoleForUser(user, role);
  }
}
```

#### 6.2 实现 RoleService

```typescript
// src/services/role.service.ts
@Injectable()
export class RoleService implements CoreRBACRole {
  async grantPermission(
    role: string,
    action: string,
    resource: string,
  ): Promise<boolean> {
    // 调用 authzSrv.addPermissionForUser(role, resource, action)
    return await this.authzSrv.addPermissionForUser(role, resource, action);
  }
}
```

### 阶段七：在控制器中使用权限控制

#### 7.1 使用装饰器方式

```typescript
@Controller('users')
export class UserController {
  @Get()
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.READ,
    resource: Resource.USERS_LIST,
    possession: AuthPossession.OWN_ANY,
  })
  async findAll() {
    return await this.userService.findAll();
  }
}
```

#### 7.2 使用服务注入方式

```typescript
@Controller('users')
export class UserController {
  constructor(
    private readonly rbacSrv: AuthZRBACService,
  ) {}

  @Get('all-users')
  @UseGuards(AuthGuard())
  async findAllUsers(@Req() request: Request) {
    const username = request.user['username'];
    const isPermitted = await this.rbacSrv.hasPermissionForUser(
      username,
      'user',
      'read:any',
    );
    if (!isPermitted) {
      throw new UnauthorizedException();
    }
    return await this.userService.findAll();
  }
}
```

### 阶段八：初始化数据

#### 8.1 创建 Seeder

```typescript
// src/seeders/DatabaseSeeder.ts
export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    // 1. 创建权限
    // 2. 创建角色
    // 3. 创建用户
    // 4. 导入 Casbin 策略
  }
}
```

#### 8.2 运行 Seeder

```bash
pnpm run seed:run:direct
```

### 阶段九：测试验证

#### 9.1 测试用户登录

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"password"}'
```

#### 9.2 测试权限控制

```bash
# 使用获取的 Token
curl -X GET http://localhost:3000/users \
  -H "Authorization: Bearer <token>"
```

---

## 使用示例

### 示例 1: 创建角色并分配权限

```typescript
// 1. 创建角色
const role = await roleService.addRole({
  name: 'editor',
  description: '内容编辑者',
});

// 2. 为角色授予权限
await roleService.grantPermission('editor', 'read:any', 'article');
await roleService.grantPermission('editor', 'write:any', 'article');

// 3. 将角色分配给用户
await roleService.assignUser('john', 'editor');
```

### 示例 2: 检查用户权限

```typescript
// 在控制器中
const username = request.user['username'];
const hasPermission = await this.rbacSrv.hasPermissionForUser(
  username,
  'article',
  'read:any',
);

if (!hasPermission) {
  throw new UnauthorizedException('无权访问');
}
```

### 示例 3: 查询用户的所有权限

```typescript
const permissions = await this.rbacSrv.getPermissionsForUser('alice');
// 返回: ['user:read:any', 'role:read:any', ...]
```

### 示例 4: 查询角色的所有用户

```typescript
const users = await this.rbacSrv.getUsersForRole('superuser');
// 返回: ['alice', 'root', ...]
```

---

## 最佳实践

### 1. 资源命名规范

- 使用小写字母和下划线：`user_roles`, `users_list`
- 资源组使用单数：`user`, `role`, `article`
- 具体资源使用复数或描述性名称：`users_list`, `user_permissions`

### 2. 动作命名规范

- 使用 `:` 分隔动作和范围：`read:any`, `read:own`, `write:any`
- 标准动作：`read`, `write`, `delete`, `update`
- 范围：`any`（所有）, `own`（自己的）

### 3. 角色设计原则

- **最小权限原则**: 只授予必要的权限
- **角色层次**: 设计清晰的角色层次（如：guest < user < manager < admin）
- **职责分离**: 不同职责使用不同角色

### 4. 策略管理

- **集中管理**: 通过数据库统一管理策略，避免文件分散
- **版本控制**: 对策略变更进行记录和审计
- **定期审查**: 定期审查和清理无效策略

### 5. 性能优化

- **策略缓存**: Casbin 会自动缓存策略，但大量策略时考虑分页加载
- **数据库索引**: 为 `casbin_rule` 表的查询字段创建索引
- **批量操作**: 使用批量 API 进行大量策略操作

### 6. 安全建议

- **JWT Secret**: 使用足够长的随机字符串（至少 32 字符）
- **密码策略**: 强制使用强密码
- **Token 过期**: 设置合理的 Token 过期时间
- **HTTPS**: 生产环境必须使用 HTTPS
- **审计日志**: 记录所有权限变更操作

### 7. 错误处理

```typescript
try {
  const hasPermission = await this.rbacSrv.hasPermissionForUser(
    username,
    resource,
    action,
  );
  if (!hasPermission) {
    throw new UnauthorizedException('无权执行此操作');
  }
} catch (error) {
  // 记录错误日志
  this.logger.error('权限检查失败', error);
  throw error;
}
```

---

## 总结

本权限管理系统通过以下方式实现了灵活的权限控制：

1. **双重权限管理**:
   - 数据库层面的 Permission 实体（业务权限）
   - Casbin 策略引擎（访问控制策略）

2. **灵活的权限模型**:
   - 支持 RBAC（基于角色的访问控制）
   - 支持资源组层级管理
   - 支持细粒度的动作控制

3. **可扩展性**:
   - 策略存储在数据库，易于动态管理
   - 支持自定义资源类型和动作
   - 易于添加新的权限规则

4. **安全性**:
   - JWT 认证
   - 策略引擎统一决策
   - 支持超级管理员（root）特殊处理

通过遵循本文档的工作流程，您可以快速建立并维护一个健壮的权限管理系统。

