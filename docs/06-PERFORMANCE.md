# 性能优化方案

## 📋 概述

性能优化是生产环境应用的关键要求。本方案将从数据库查询、缓存策略、响应压缩、连接池优化等多个维度提升系统性能。

## 🎯 优化目标

1. **响应时间**：API响应时间 < 200ms（P95）
2. **吞吐量**：支持1000+ QPS
3. **数据库优化**：查询时间 < 50ms
4. **缓存命中率**：> 80%
5. **资源利用**：CPU < 70%, 内存 < 80%
6. **并发处理**：支持1000+并发连接

## 🔍 当前问题分析

### 1. 数据库查询未优化

**问题：**
- 缺少索引
- N+1查询问题
- 查询未使用连接池优化

**风险等级：** 🟡 中等

### 2. 缺少缓存机制

**问题：**
- 频繁查询数据库
- 权限检查每次都查询Casbin
- 用户信息未缓存

**风险等级：** 🟡 中等

### 3. 响应未压缩

**问题：**
- 大响应体未压缩
- 增加网络传输时间

**风险等级：🟢 轻微**

## 🛠️ 实施方案

### 阶段一：数据库查询优化

#### 1.1 添加数据库索引

**`src/entities/user.entity.ts`** (更新索引)
```typescript
import { Entity, Index } from '@mikro-orm/core';

@Entity({ tableName: 'users' })
@Index({ properties: ['username'], unique: true })
@Index({ properties: ['email'] }) // 添加邮箱索引
@Index({ properties: ['isActive', 'createdAt'] }) // 复合索引
@Index({ properties: ['username', 'isActive'] }) // 查询优化索引
export class User {
  // ... 实体定义
}
```

**`src/entities/role.entity.ts`** (更新索引)
```typescript
@Entity({ tableName: 'roles' })
@Index({ properties: ['name'], unique: true })
@Index({ properties: ['isActive'] }) // 添加状态索引
export class Role {
  // ... 实体定义
}
```

#### 1.2 优化查询方法

**`src/services/user.service.ts`** (优化查询)
```typescript
@Injectable()
export class UserService {
  /**
   * 优化：使用fields指定字段，避免查询不必要的数据
   */
  async findAll(page: number = 1, limit: number = 20): Promise<{
    data: User[];
    total: number;
    page: number;
    limit: number;
  }> {
    const [data, total] = await this.userRepository.findAndCount(
      { isActive: true },
      {
        fields: ['id', 'username', 'email', 'fullName', 'isActive', 'createdAt'],
        populate: ['roles'], // 使用populate避免N+1
        limit,
        offset: (page - 1) * limit,
        orderBy: { createdAt: 'DESC' },
      },
    );

    return { data, total, page, limit };
  }

  /**
   * 优化：使用QueryBuilder进行复杂查询
   */
  async findUsersWithRoles(): Promise<User[]> {
    return await this.userRepository.createQueryBuilder('user')
      .leftJoin('user.roles', 'role')
      .where('user.isActive = ?', [true])
      .andWhere('role.isActive = ?', [true])
      .getResult();
  }

  /**
   * 优化：使用findOne with populate避免多次查询
   */
  async findByIdWithRelations(id: string): Promise<User | null> {
    return await this.userRepository.findOne(
      { id },
      { populate: ['roles', 'roles.permissions'] }, // 一次性加载所有关联
    );
  }
}
```

#### 1.3 连接池优化

**`src/mikro-orm.config.ts`** (优化连接池配置)
```typescript
export const getMikroOrmConfig = (configService: ConfigService): MikroOrmModuleSyncOptions => ({
  // ... 其他配置
  pool: {
    min: 5, // 最小连接数
    max: 20, // 最大连接数（根据服务器资源调整）
  },
  driverOptions: {
    connection: {
      statement_timeout: 30000, // 语句超时
      query_timeout: 30000, // 查询超时
    },
  },
});
```

### 阶段二：缓存策略实现

#### 2.1 安装Redis

```bash
npm install cache-manager
npm install cache-manager-redis-store
npm install --save-dev @types/cache-manager
```

#### 2.2 配置缓存模块

**`src/cache/cache.module.ts`** (新建)
```typescript
import { Module } from '@nestjs/common';
import { CacheModule as NestCacheModule } from '@nestjs/cache-manager';
import { ConfigService } from '../services/config.service';
import * as redisStore from 'cache-manager-redis-store';

@Module({
  imports: [
    NestCacheModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const redisConfig = {
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
          password: configService.get('REDIS_PASSWORD'),
          db: configService.get('REDIS_DB', 0),
        };

        return {
          store: redisStore,
          ...redisConfig,
          ttl: 300, // 默认TTL 5分钟
          max: 1000, // 最大缓存项数
        };
      },
      inject: [ConfigService],
    }),
  ],
  exports: [NestCacheModule],
})
export class CacheModule {}
```

#### 2.3 实现用户缓存服务

**`src/services/user-cache.service.ts`** (新建)
```typescript
import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { User } from '../entities/user.entity';

@Injectable()
export class UserCacheService {
  private readonly USER_CACHE_TTL = 300; // 5分钟
  private readonly USER_LIST_CACHE_TTL = 60; // 1分钟

  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  /**
   * 获取用户缓存
   */
  async getUser(username: string): Promise<User | null> {
    const key = `user:${username}`;
    return await this.cacheManager.get<User>(key);
  }

  /**
   * 设置用户缓存
   */
  async setUser(username: string, user: User): Promise<void> {
    const key = `user:${username}`;
    await this.cacheManager.set(key, user, this.USER_CACHE_TTL);
  }

  /**
   * 删除用户缓存
   */
  async deleteUser(username: string): Promise<void> {
    const key = `user:${username}`;
    await this.cacheManager.del(key);
    // 同时清除用户列表缓存
    await this.cacheManager.del('users:list');
  }

  /**
   * 获取用户列表缓存
   */
  async getUserList(page: number, limit: number): Promise<User[] | null> {
    const key = `users:list:${page}:${limit}`;
    return await this.cacheManager.get<User[]>(key);
  }

  /**
   * 设置用户列表缓存
   */
  async setUserList(page: number, limit: number, users: User[]): Promise<void> {
    const key = `users:list:${page}:${limit}`;
    await this.cacheManager.set(key, users, this.USER_LIST_CACHE_TTL);
  }

  /**
   * 清除所有用户相关缓存
   */
  async clearAllUserCache(): Promise<void> {
    // 这里可以使用Redis的KEYS命令或SCAN命令
    // 但要注意性能影响
  }
}
```

#### 2.4 更新UserService使用缓存

**`src/services/user.service.ts`** (集成缓存)
```typescript
import { UserCacheService } from './user-cache.service';

@Injectable()
export class UserService {
  constructor(
    // ... 其他依赖
    private readonly userCacheService: UserCacheService,
  ) {}

  async findByUserName(username: string): Promise<User | null> {
    // 先查缓存
    const cached = await this.userCacheService.getUser(username);
    if (cached) {
      return cached;
    }

    // 缓存未命中，查数据库
    const user = await this.userRepository.findOne({
      where: { username },
      relations: ['roles'],
    });

    // 写入缓存
    if (user) {
      await this.userCacheService.setUser(username, user);
    }

    return user;
  }

  async findAll(page: number = 1, limit: number = 20) {
    // 先查缓存
    const cached = await this.userCacheService.getUserList(page, limit);
    if (cached) {
      return { data: cached, total: cached.length, page, limit };
    }

    // 查询数据库
    const result = await this.findAndCountFromDB(page, limit);

    // 写入缓存
    await this.userCacheService.setUserList(page, limit, result.data);

    return result;
  }

  async addUser(userData: Partial<User>): Promise<User> {
    const user = await this.addUserToDB(userData);
    
    // 清除相关缓存
    await this.userCacheService.deleteUser(user.username);
    
    return user;
  }
}
```

#### 2.5 实现权限缓存

**`src/services/permission-cache.service.ts`** (新建)
```typescript
import { Injectable, Inject } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { AuthZRBACService } from 'nest-authz';

@Injectable()
export class PermissionCacheService {
  private readonly PERMISSION_CACHE_TTL = 600; // 10分钟

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly authzService: AuthZRBACService,
  ) {}

  /**
   * 检查用户权限（带缓存）
   */
  async hasPermission(
    username: string,
    resource: string,
    action: string,
  ): Promise<boolean> {
    const key = `permission:${username}:${resource}:${action}`;
    
    // 先查缓存
    const cached = await this.cacheManager.get<boolean>(key);
    if (cached !== undefined) {
      return cached;
    }

    // 查询权限
    const hasPermission = await this.authzService.hasPermissionForUser(
      username,
      resource,
      action,
    );

    // 写入缓存
    await this.cacheManager.set(key, hasPermission, this.PERMISSION_CACHE_TTL);

    return hasPermission;
  }

  /**
   * 清除用户权限缓存
   */
  async clearUserPermissions(username: string): Promise<void> {
    // 使用通配符删除（需要Redis支持）
    const pattern = `permission:${username}:*`;
    // 实现删除逻辑
  }
}
```

### 阶段三：响应压缩

#### 3.1 启用响应压缩

**`src/main.ts`** (添加压缩中间件)
```typescript
import * as compression from 'compression';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 启用响应压缩
  app.use(compression({
    level: 6, // 压缩级别 1-9
    threshold: 1024, // 只压缩大于1KB的响应
    filter: (req, res) => {
      if (req.headers['x-no-compression']) {
        return false;
      }
      return compression.filter(req, res);
    },
  }));

  // ... 其他配置
}
```

安装依赖：
```bash
npm install compression
npm install --save-dev @types/compression
```

### 阶段四：请求限流

#### 4.1 安装限流中间件

```bash
npm install @nestjs/throttler
```

#### 4.2 配置限流

**`src/app.module.ts`** (添加限流)
```typescript
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        ttl: configService.security.rateLimitTtl,
        limit: configService.security.rateLimitMax,
      }),
      inject: [ConfigService],
    }),
    // ... 其他模块
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // ... 其他providers
  ],
})
export class AppModule {}
```

#### 4.3 控制器级别限流

**`src/controllers/auth.controller.ts`** (添加限流装饰器)
```typescript
import { Throttle } from '@nestjs/throttler';

@Controller('auth')
export class AuthController {
  @Throttle(5, 60) // 每分钟最多5次
  @Post('login')
  async login(@Body() credentials: LoginInput) {
    // ...
  }

  @Throttle(3, 60) // 每分钟最多3次
  @Post('register')
  async register(@Body() userDto: RegisterInput) {
    // ...
  }
}
```

### 阶段五：查询优化技巧

#### 5.1 使用批量操作

**`src/services/user.service.ts`** (批量操作)
```typescript
/**
 * 批量创建用户
 */
async createBatch(usersData: Partial<User>[]): Promise<User[]> {
  // 使用事务确保原子性
  return await this.userRepository.manager.transaction(
    async (transactionalEntityManager) => {
      const users = usersData.map((data) =>
        transactionalEntityManager.create(User, data),
      );
      return await transactionalEntityManager.save(User, users);
    },
  );
}

/**
 * 批量更新
 */
async updateBatch(
  updates: Array<{ id: string; data: Partial<User> }>,
): Promise<void> {
  await this.userRepository.manager.transaction(
    async (transactionalEntityManager) => {
      await Promise.all(
        updates.map(({ id, data }) =>
          transactionalEntityManager.update(User, id, data),
        ),
      );
    },
  );
}
```

#### 5.2 使用原生查询优化

**`src/services/user.service.ts`** (原生查询)
```typescript
/**
 * 使用原生SQL进行复杂查询
 */
async findActiveUsersCount(): Promise<number> {
  const result = await this.userRepository.query(
    `
    SELECT COUNT(*) as count
    FROM users
    WHERE "isActive" = true
    AND "createdAt" > NOW() - INTERVAL '30 days'
    `,
  );
  return parseInt(result[0].count, 10);
}
```

### 阶段六：性能监控

#### 6.1 添加性能监控中间件

**`src/common/middleware/performance.middleware.ts`** (新建)
```typescript
import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class PerformanceMiddleware implements NestMiddleware {
  private readonly logger = new Logger(PerformanceMiddleware.name);

  use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const { method, originalUrl } = req;
      const { statusCode } = res;

      // 记录慢查询
      if (duration > 1000) {
        this.logger.warn(
          `Slow request: ${method} ${originalUrl} - ${statusCode} - ${duration}ms`,
        );
      }

      // 记录性能指标
      this.logger.debug(
        `${method} ${originalUrl} - ${statusCode} - ${duration}ms`,
      );
    });

    next();
  }
}
```

#### 6.2 注册中间件

**`src/app.module.ts`** (注册中间件)
```typescript
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { PerformanceMiddleware } from './common/middleware/performance.middleware';

@Module({
  // ...
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(PerformanceMiddleware).forRoutes('*');
  }
}
```

## 📋 实施检查清单

### 数据库优化
- [ ] 添加必要的索引
- [ ] 优化查询方法
- [ ] 配置连接池
- [ ] 启用查询缓存
- [ ] 解决N+1查询问题

### 缓存实现
- [ ] 安装Redis
- [ ] 配置缓存模块
- [ ] 实现用户缓存
- [ ] 实现权限缓存
- [ ] 更新服务使用缓存

### 响应优化
- [ ] 启用响应压缩
- [ ] 配置压缩参数
- [ ] 测试压缩效果

### 限流保护
- [ ] 配置全局限流
- [ ] 配置控制器限流
- [ ] 测试限流效果

### 性能监控
- [ ] 添加性能中间件
- [ ] 记录慢查询
- [ ] 监控资源使用

## 🧪 性能测试

### 使用Apache Bench测试

```bash
# 测试登录接口
ab -n 1000 -c 100 -p login.json -T application/json http://localhost:3000/auth/login

# 测试用户列表接口
ab -n 1000 -c 100 -H "Authorization: Bearer token" http://localhost:3000/users
```

### 使用Artillery测试

**`artillery.config.yml`** (新建)
```yaml
config:
  target: 'http://localhost:3000'
  phases:
    - duration: 60
      arrivalRate: 10
      name: "Warm up"
    - duration: 120
      arrivalRate: 50
      name: "Ramp up"
    - duration: 300
      arrivalRate: 100
      name: "Sustained load"
scenarios:
  - name: "API Load Test"
    flow:
      - post:
          url: "/auth/login"
          json:
            username: "testuser"
            password: "password"
      - get:
          url: "/users"
          headers:
            Authorization: "Bearer {{ token }}"
```

## 📊 性能指标

### 目标指标

| 指标 | 目标值 | 当前值 |
|------|--------|--------|
| API响应时间(P95) | < 200ms | - |
| API响应时间(P99) | < 500ms | - |
| 数据库查询时间 | < 50ms | - |
| 缓存命中率 | > 80% | - |
| 吞吐量(QPS) | > 1000 | - |
| 并发连接数 | > 1000 | - |

### 监控工具

1. **APM工具**：New Relic, DataDog, AppDynamics
2. **日志分析**：ELK Stack, Splunk
3. **性能分析**：Node.js Profiler, Clinic.js
4. **数据库监控**：pg_stat_statements, slow query log

## ⚠️ 注意事项

1. **缓存失效**：确保缓存及时更新
2. **缓存穿透**：防止恶意请求绕过缓存
3. **缓存雪崩**：设置随机TTL避免同时失效
4. **连接池大小**：根据实际负载调整
5. **索引维护**：定期分析索引使用情况

## 🔄 后续优化

1. 实现数据库读写分离
2. 添加CDN加速静态资源
3. 实现消息队列异步处理
4. 添加GraphQL支持（按需）
5. 实现微服务架构（如需要）

---

**下一步**：完成性能优化后，继续实施 [部署与运维方案](./07-DEPLOYMENT.md)

