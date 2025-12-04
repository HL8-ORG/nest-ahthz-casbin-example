# 数据持久化方案

## 📋 概述

当前项目使用内存数组存储数据，这仅适用于演示场景。本方案将项目迁移到使用数据库进行数据持久化，支持生产环境使用。

## 🎯 优化目标

1. **数据库选型**：选择合适的数据库（PostgreSQL推荐）
2. **ORM集成**：使用MikroORM进行数据库操作
3. **实体定义**：创建用户、角色等实体模型
4. **数据迁移**：从内存数据迁移到数据库
5. **连接池配置**：优化数据库连接管理
6. **事务支持**：确保数据一致性

## 🔍 当前问题分析

### 1. 内存存储问题

**问题位置：**
- `src/fake-data.ts` - 使用内存数组存储用户数据
- `src/services/user.service.ts` - 直接操作内存数组

**风险等级：** 🔴 严重

**影响：**
- 数据在服务重启后丢失
- 无法支持多实例部署
- 无法进行数据备份和恢复
- 性能受限

### 2. 缺少数据模型

**问题：**
- 没有定义数据实体
- 没有数据库schema
- 没有数据迁移机制

**风险等级：** 🟡 中等

## 🛠️ 实施方案

### 阶段一：数据库选型与准备

#### 1.1 数据库选型

**推荐：PostgreSQL**

**优势：**
- 开源且功能强大
- 支持ACID事务
- 良好的JSON支持
- 丰富的索引类型
- 成熟的生态系统

**备选方案：**
- MySQL/MariaDB：适合传统应用
- SQLite：适合小型应用或开发环境

#### 1.2 安装依赖

```bash
# MikroORM核心包
npm install mikro-orm @mikro-orm/core @mikro-orm/nestjs @mikro-orm/postgresql

# PostgreSQL驱动
npm install pg

# 开发依赖
npm install --save-dev @types/pg

# MikroORM CLI工具
npm install --save-dev @mikro-orm/cli
```

#### 1.3 数据库初始化

**创建数据库：**
```sql
-- PostgreSQL
CREATE DATABASE nest_authz;
CREATE USER nest_authz_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE nest_authz TO nest_authz_user;
```

### 阶段二：实体定义

#### 2.1 用户实体

**`src/entities/user.entity.ts`** (新建)
```typescript
import {
  Entity,
  PrimaryKey,
  Property,
  ManyToMany,
  Collection,
  Index,
} from '@mikro-orm/core';
import { Role } from './role.entity';

/**
 * 用户实体
 */
@Entity({ tableName: 'users' })
@Index({ properties: ['username'], unique: true })
export class User {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 50, unique: true })
  username!: string;

  @Property({ type: 'varchar', length: 255 })
  password!: string; // 存储bcrypt哈希后的密码

  @Property({ type: 'varchar', length: 100, nullable: true })
  email?: string;

  @Property({ type: 'varchar', length: 50, nullable: true })
  fullName?: string;

  @Property({ type: 'boolean', default: true })
  isActive: boolean = true;

  @ManyToMany(() => Role, (role) => role.users, {
    pivotTable: 'user_roles',
    joinColumn: 'user_id',
    inverseJoinColumn: 'role_id',
  })
  roles = new Collection<Role>(this);

  @Property({ type: 'timestamp', defaultRaw: 'now()' })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp', defaultRaw: 'now()', onUpdate: () => new Date() })
  updatedAt: Date = new Date();

  // 虚拟字段，不存储到数据库
  toJSON() {
    const { password, ...rest } = this;
    return rest;
  }
}
```

#### 2.2 角色实体

**`src/entities/role.entity.ts`** (新建)
```typescript
import {
  Entity,
  PrimaryKey,
  Property,
  ManyToMany,
  Collection,
  Index,
} from '@mikro-orm/core';
import { User } from './user.entity';
import { Permission } from './permission.entity';

/**
 * 角色实体
 */
@Entity({ tableName: 'roles' })
@Index({ properties: ['name'], unique: true })
export class Role {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 50, unique: true })
  name!: string;

  @Property({ type: 'varchar', length: 200, nullable: true })
  description?: string;

  @Property({ type: 'boolean', default: true })
  isActive: boolean = true;

  @ManyToMany(() => User, (user) => user.roles)
  users = new Collection<User>(this);

  @ManyToMany(() => Permission, (permission) => permission.roles, {
    pivotTable: 'role_permissions',
    joinColumn: 'role_id',
    inverseJoinColumn: 'permission_id',
  })
  permissions = new Collection<Permission>(this);

  @Property({ type: 'timestamp', defaultRaw: 'now()' })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp', defaultRaw: 'now()', onUpdate: () => new Date() })
  updatedAt: Date = new Date();
}
```

#### 2.3 权限实体

**`src/entities/permission.entity.ts`** (新建)
```typescript
import {
  Entity,
  PrimaryKey,
  Property,
  ManyToMany,
  Collection,
  Index,
  Unique,
} from '@mikro-orm/core';
import { Role } from './role.entity';

/**
 * 权限实体
 */
@Entity({ tableName: 'permissions' })
@Unique({ properties: ['resource', 'action'] })
export class Permission {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 100 })
  resource!: string; // 资源名称，如 'user', 'role'

  @Property({ type: 'varchar', length: 50 })
  action!: string; // 操作，如 'read:any', 'write:own'

  @Property({ type: 'varchar', length: 200, nullable: true })
  description?: string;

  @ManyToMany(() => Role, (role) => role.permissions)
  roles = new Collection<Role>(this);

  @Property({ type: 'timestamp', defaultRaw: 'now()' })
  createdAt: Date = new Date();

  @Property({ type: 'timestamp', defaultRaw: 'now()', onUpdate: () => new Date() })
  updatedAt: Date = new Date();
}
```

#### 2.4 实体导出

**`src/entities/index.ts`** (新建)
```typescript
export * from './user.entity';
export * from './role.entity';
export * from './permission.entity';
```

### 阶段三：MikroORM配置

#### 3.1 创建MikroORM配置

**`src/mikro-orm.config.ts`** (新建)
```typescript
import { MikroOrmModuleSyncOptions } from '@mikro-orm/nestjs';
import { ConfigService } from './services/config.service';
import { User, Role, Permission } from './entities';

export const getMikroOrmConfig = (configService: ConfigService): MikroOrmModuleSyncOptions => ({
  type: 'postgresql',
  host: configService.database.host,
  port: configService.database.port,
  user: configService.database.username,
  password: configService.database.password,
  dbName: configService.database.database,
  entities: [User, Role, Permission],
  migrations: {
    path: './src/migrations',
    pattern: /^[\w-]+\d+\.(ts|js)$/,
    transactional: true,
    disableForeignKeys: false,
    allOrNothing: true,
    dropTables: false,
    safe: true,
    snapshot: true,
  },
  seeder: {
    path: './src/seeders',
    defaultSeeder: 'DatabaseSeeder',
  },
  debug: configService.isDevelopment(),
  allowGlobalContext: false,
  pool: {
    min: 2,
    max: 10,
  },
  driverOptions: {
    connection: {
      ssl: configService.isProduction()
        ? { rejectUnauthorized: false }
        : false,
    },
  },
});
```

#### 3.2 更新AppModule

**`src/app.module.ts`** (添加MikroORM)
```typescript
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ConfigService } from './services/config.service';
import { User, Role, Permission } from './entities';
import { getMikroOrmConfig } from './mikro-orm.config';

@Module({
  imports: [
    ConfigModule,
    MikroOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => getMikroOrmConfig(configService),
      inject: [ConfigService],
    }),
    MikroOrmModule.forFeature([User, Role, Permission]),
    // ... 其他模块
  ],
  // ...
})
export class AppModule {}
```

### 阶段四：EntityManager模式重构

#### 4.1 更新UserService

**`src/services/user.service.ts`** (重构)
```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/core';
import { User } from '../entities/user.entity';
import { CoreRBACUser } from '../interfaces';
import { AuthZRBACService } from 'nest-authz';
import { PasswordService } from './password.service';

@Injectable()
export class UserService implements CoreRBACUser {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: EntityRepository<User>,
    private readonly em: EntityManager,
    private readonly authzSrv: AuthZRBACService,
    private readonly passwordService: PasswordService,
  ) {}

  async addUser(userData: Partial<User>): Promise<User> {
    const existingUser = await this.userRepository.findOne({
      username: userData.username,
    });

    if (existingUser) {
      throw new BadRequestException(
        `The user ${userData.username} already exists.`,
      );
    }

    // 加密密码
    const hashedPassword = await this.passwordService.hashPassword(
      userData.password!,
    );

    const user = this.userRepository.create({
      ...userData,
      password: hashedPassword,
    });

    await this.em.persistAndFlush(user);
    return user;
  }

  async deleteUser(username: string): Promise<boolean> {
    const user = await this.userRepository.findOne({
      username,
    });

    if (!user) {
      throw new NotFoundException(`The user ${username} not found.`);
    }

    await this.em.removeAndFlush(user);
    return await this.authzSrv.deleteUser(username);
  }

  async assignedRoles(username: string): Promise<string[]> {
    const user = await this.userRepository.findOne(
      { username },
      { populate: ['roles'] },
    );

    if (!user) {
      throw new NotFoundException(`The user ${username} not found.`);
    }

    // 从数据库角色获取
    await user.roles.loadItems();
    const dbRoles = user.roles.getItems().map((role) => role.name);

    // 从Casbin获取隐式角色
    const casbinRoles = await this.authzSrv.getImplicitRolesForUser(username);

    // 合并并去重
    return [...new Set([...dbRoles, ...casbinRoles])];
  }

  async userPermissions(username: string): Promise<string[][]> {
    const user = await this.userRepository.findOne({
      username,
    });

    if (!user) {
      throw new NotFoundException(`The user ${username} not found.`);
    }

    return this.authzSrv.getImplicitPermissionsForUser(username);
  }

  async exists(username: string): Promise<boolean> {
    const count = await this.userRepository.count({
      username,
    });
    return count > 0;
  }

  async findAll(): Promise<User[]> {
    const users = await this.userRepository.findAll({
      populate: ['roles'],
      fields: ['id', 'username', 'email', 'fullName', 'isActive', 'createdAt', 'updatedAt'],
    });
    return users;
  }

  async findById(id: string): Promise<User | null> {
    return await this.userRepository.findOne(
      { id },
      { populate: ['roles'] },
    );
  }

  async findByUserName(username: string): Promise<User | null> {
    return await this.userRepository.findOne(
      { username },
      { populate: ['roles'] },
    );
  }

  async verifyCredentials(
    username: string,
    password: string,
  ): Promise<User | null> {
    const user = await this.userRepository.findOne({
      username,
      isActive: true,
    });

    if (!user) {
      return null;
    }

    const isPasswordCorrect = await this.passwordService.comparePassword(
      password,
      user.password,
    );

    if (!isPasswordCorrect) {
      return null;
    }

    return user;
  }
}
```

#### 4.2 创建RoleService

**`src/services/role.service.ts`** (重构)
```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/core';
import { Role } from '../entities/role.entity';
import { Permission } from '../entities/permission.entity';

@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepository: EntityRepository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepository: EntityRepository<Permission>,
    private readonly em: EntityManager,
  ) {}

  async create(roleData: Partial<Role>): Promise<Role> {
    const existingRole = await this.roleRepository.findOne({
      name: roleData.name,
    });

    if (existingRole) {
      throw new BadRequestException(`Role ${roleData.name} already exists.`);
    }

    const role = this.roleRepository.create(roleData);
    await this.em.persistAndFlush(role);
    return role;
  }

  async findAll(): Promise<Role[]> {
    return await this.roleRepository.findAll({
      populate: ['permissions'],
    });
  }

  async findOne(id: string): Promise<Role> {
    const role = await this.roleRepository.findOne(
      { id },
      { populate: ['permissions', 'users'] },
    );

    if (!role) {
      throw new NotFoundException(`Role with ID ${id} not found.`);
    }

    return role;
  }

  async findByName(name: string): Promise<Role | null> {
    return await this.roleRepository.findOne(
      { name },
      { populate: ['permissions'] },
    );
  }

  async update(id: string, roleData: Partial<Role>): Promise<Role> {
    const role = await this.findOne(id);
    this.em.assign(role, roleData);
    await this.em.flush();
    return role;
  }

  async delete(id: string): Promise<void> {
    const role = await this.findOne(id);
    await this.em.removeAndFlush(role);
  }

  async assignPermission(
    roleId: string,
    permissionId: string,
  ): Promise<Role> {
    const role = await this.findOne(roleId);
    const permission = await this.permissionRepository.findOne({
      id: permissionId,
    });

    if (!permission) {
      throw new NotFoundException(`Permission with ID ${permissionId} not found.`);
    }

    await role.permissions.loadItems();
    
    // 检查是否已存在
    const exists = role.permissions.getItems().some((p) => p.id === permissionId);
    if (exists) {
      return role;
    }

    role.permissions.add(permission);
    await this.em.flush();
    return role;
  }

  async removePermission(
    roleId: string,
    permissionId: string,
  ): Promise<Role> {
    const role = await this.findOne(roleId);
    await role.permissions.loadItems();
    role.permissions.remove(
      role.permissions.getItems().find((p) => p.id === permissionId)!,
    );
    await this.em.flush();
    return role;
  }
}
```

### 阶段五：数据迁移

#### 5.1 MikroORM迁移

MikroORM使用CLI工具自动生成迁移文件，无需手动编写SQL。

**创建初始迁移：**
```bash
npx mikro-orm migration:create --name=InitialSchema
```

**运行迁移：**
```bash
npx mikro-orm migration:up
```

**回滚迁移：**
```bash
npx mikro-orm migration:down
```

MikroORM会根据实体定义自动生成迁移SQL，迁移文件会保存在 `src/migrations` 目录。

#### 5.2 创建数据种子脚本

**`src/seeders/DatabaseSeeder.ts`** (新建)
```typescript
import { Seeder } from '@mikro-orm/seeder';
import { EntityManager } from '@mikro-orm/core';
import { User } from '../entities/user.entity';
import { Role } from '../entities/role.entity';
import { Permission } from '../entities/permission.entity';
import * as bcrypt from 'bcrypt';

export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    // 创建权限
    const permissions = [
      em.create(Permission, { resource: 'user', action: 'read:any' }),
      em.create(Permission, { resource: 'user', action: 'read:own' }),
      em.create(Permission, { resource: 'user_roles', action: 'read:any' }),
      em.create(Permission, { resource: 'user_permissions', action: 'read:any' }),
      em.create(Permission, { resource: 'role', action: 'read:any' }),
      em.create(Permission, { resource: 'role_permissions', action: 'read:any' }),
    ];

    await em.persistAndFlush(permissions);

    // 创建角色
    const superuserRole = em.create(Role, {
      name: 'superuser',
      description: 'Super user with all permissions',
      permissions: permissions,
    });

    const managerRole = em.create(Role, {
      name: 'manager',
      description: 'Manager role',
      permissions: permissions.filter(
        (p) => p.resource === 'user_roles' && p.action === 'read:any',
      ),
    });

    const guestRole = em.create(Role, {
      name: 'guest',
      description: 'Guest role',
      permissions: permissions.filter(
        (p) => p.resource === 'user' && p.action === 'read:own',
      ),
    });

    await em.persistAndFlush([superuserRole, managerRole, guestRole]);

    // 创建用户
    const users = [
      em.create(User, {
        username: 'alice',
        password: await bcrypt.hash('password', 10),
        roles: [superuserRole],
      }),
      em.create(User, {
        username: 'bob',
        password: await bcrypt.hash('password', 10),
        roles: [guestRole],
      }),
      em.create(User, {
        username: 'tom',
        password: await bcrypt.hash('password', 10),
        roles: [managerRole],
      }),
    ];

    await em.persistAndFlush(users);

    console.log('Initial data seeded successfully');
  }
}
```

**运行种子：**
```bash
npx mikro-orm seeder:run
```

### 阶段六：MikroORM CLI配置

#### 6.1 创建MikroORM CLI配置

**`mikro-orm.config.ts`** (根目录，新建)
```typescript
import { defineConfig } from '@mikro-orm/postgresql';
import { ConfigService } from './src/services/config.service';
import { User, Role, Permission } from './src/entities';

const configService = new ConfigService();

export default defineConfig({
  host: configService.database.host,
  port: configService.database.port,
  user: configService.database.username,
  password: configService.database.password,
  dbName: configService.database.database,
  entities: [User, Role, Permission],
  migrations: {
    path: './src/migrations',
    pattern: /^[\w-]+\d+\.(ts|js)$/,
    transactional: true,
    disableForeignKeys: false,
    allOrNothing: true,
    dropTables: false,
    safe: true,
    snapshot: true,
  },
  seeder: {
    path: './src/seeders',
    defaultSeeder: 'DatabaseSeeder',
  },
  debug: configService.isDevelopment(),
  allowGlobalContext: false,
  pool: {
    min: 2,
    max: 10,
  },
  driverOptions: {
    connection: {
      ssl: configService.isProduction()
        ? { rejectUnauthorized: false }
        : false,
    },
  },
});
```

#### 6.2 更新package.json脚本

```json
{
  "scripts": {
    "mikro-orm": "mikro-orm",
    "migration:create": "mikro-orm migration:create",
    "migration:up": "mikro-orm migration:up",
    "migration:down": "mikro-orm migration:down",
    "migration:list": "mikro-orm migration:list",
    "migration:pending": "mikro-orm migration:pending",
    "schema:create": "mikro-orm schema:create",
    "schema:update": "mikro-orm schema:update",
    "schema:drop": "mikro-orm schema:drop",
    "seed:run": "mikro-orm seeder:run"
  }
}
```

## 📋 实施检查清单

### 数据库准备
- [ ] 安装PostgreSQL（或选择其他数据库）
- [ ] 创建数据库和用户
- [ ] 配置数据库连接参数

### 依赖安装
- [ ] 安装 `mikro-orm`、`@mikro-orm/core`、`@mikro-orm/nestjs`、`@mikro-orm/postgresql`
- [ ] 安装数据库驱动（`pg`）
- [ ] 安装类型定义（`@types/pg`）
- [ ] 安装MikroORM CLI工具（`@mikro-orm/cli`）

### 实体定义
- [ ] 创建 `User` 实体（使用MikroORM装饰器）
- [ ] 创建 `Role` 实体（使用MikroORM装饰器）
- [ ] 创建 `Permission` 实体（使用MikroORM装饰器）
- [ ] 定义实体关系（ManyToMany，使用Collection）

### MikroORM配置
- [ ] 创建 `mikro-orm.config.ts` 配置文件
- [ ] 在 `AppModule` 中配置MikroORM
- [ ] 配置连接池参数
- [ ] 配置迁移和种子路径

### 服务重构
- [ ] 重构 `UserService` 使用EntityRepository和EntityManager
- [ ] 重构 `RoleService` 使用EntityRepository和EntityManager
- [ ] 更新所有数据访问方法（使用MikroORM API）

### 数据迁移
- [ ] 使用MikroORM CLI创建初始迁移
- [ ] 创建数据种子类（DatabaseSeeder）
- [ ] 测试迁移脚本
- [ ] 备份现有数据（如果有）

### 测试验证
- [ ] 单元测试更新
- [ ] E2E测试更新
- [ ] 数据一致性验证

## 🧪 测试验证

### 单元测试示例

**`src/services/user.service.spec.ts`** (更新)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import { EntityRepository, EntityManager } from '@mikro-orm/core';
import { UserService } from './user.service';
import { User } from '../entities/user.entity';
import { AuthZRBACService } from 'nest-authz';
import { PasswordService } from './password.service';

describe('UserService', () => {
  let service: UserService;
  let repository: EntityRepository<User>;
  let em: EntityManager;

  const mockRepository = {
    findOne: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
  };

  const mockEntityManager = {
    persistAndFlush: jest.fn(),
    removeAndFlush: jest.fn(),
    flush: jest.fn(),
  };

  const mockAuthzService = {
    deleteUser: jest.fn(),
    getImplicitRolesForUser: jest.fn(),
    getImplicitPermissionsForUser: jest.fn(),
  };

  const mockPasswordService = {
    hashPassword: jest.fn(),
    comparePassword: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: getRepositoryToken(User),
          useValue: mockRepository,
        },
        {
          provide: EntityManager,
          useValue: mockEntityManager,
        },
        {
          provide: AuthZRBACService,
          useValue: mockAuthzService,
        },
        {
          provide: PasswordService,
          useValue: mockPasswordService,
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
    repository = module.get<EntityRepository<User>>(getRepositoryToken(User));
    em = module.get<EntityManager>(EntityManager);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // 添加更多测试用例...
});
```

## 📊 性能优化建议

### 1. 数据库索引

```typescript
// 在实体上添加索引
@Index(['username'])
@Index(['email'])
@Index(['isActive', 'createdAt'])
```

### 2. 查询优化

```typescript
// 使用fields指定字段，避免查询不必要的数据
async findAll(): Promise<User[]> {
  return await this.userRepository.findAll({
    fields: ['id', 'username', 'email'],
    populate: ['roles'],
    limit: 100, // 分页
    offset: 0,
  });
}
```

### 3. 连接池配置

```typescript
extra: {
  max: 20, // 根据服务器资源调整
  min: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
}
```

## ⚠️ 注意事项

1. **迁移管理**：MikroORM使用迁移管理schema，生产环境不要使用自动同步
2. **连接池**：根据实际负载调整连接池大小（pool.min和pool.max）
3. **事务**：使用EntityManager的transaction方法确保数据一致性
4. **集合延迟加载**：MikroORM使用Collection管理关系，需要显式调用loadItems()加载关联数据
5. **备份**：定期备份数据库
6. **监控**：监控数据库性能和连接数
7. **实体管理**：使用persistAndFlush()保存实体，flush()提交更改

## 🔄 后续优化

1. 实现数据库读写分离
2. 添加Redis缓存层
3. 实现数据库分片（如需要）
4. 添加数据库监控和告警
5. 优化慢查询

---

**下一步**：完成数据持久化后，继续实施 [配置管理方案](./03-CONFIG.md)

