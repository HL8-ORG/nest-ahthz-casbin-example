# 配置管理方案

## 📋 概述

配置管理是应用架构的重要组成部分。本方案将建立完善的配置管理体系，支持多环境部署、配置验证、敏感信息加密等功能。

## 🎯 优化目标

1. **环境变量管理**：规范化环境变量使用
2. **多环境支持**：开发、测试、生产环境配置分离
3. **配置验证**：启动时验证配置完整性
4. **类型安全**：提供类型安全的配置访问
5. **敏感信息保护**：加密存储敏感配置
6. **配置热更新**：支持配置动态更新（可选）

## 🔍 当前问题分析

### 1. 配置分散

**问题：**
- 配置硬编码在代码中
- 没有统一配置管理
- 缺少配置验证

**风险等级：** 🟡 中等

### 2. 缺少环境隔离

**问题：**
- 没有区分不同环境的配置
- 开发和生产使用相同配置

**风险等级：** 🟡 中等

## 🛠️ 实施方案

### 阶段一：基础配置管理

#### 1.1 安装依赖

```bash
npm install @nestjs/config
npm install joi
npm install --save-dev @types/joi
```

#### 1.2 配置结构设计

**配置分类：**
- 应用配置（端口、环境等）
- 数据库配置
- JWT配置
- 日志配置
- 第三方服务配置

#### 1.3 创建配置Schema

**`src/config/config.schema.ts`** (新建)
```typescript
import * as Joi from 'joi';

/**
 * 应用配置验证Schema
 */
export const configValidationSchema = Joi.object({
  // 应用配置
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test', 'staging')
    .default('development'),
  PORT: Joi.number().default(3000),
  APP_NAME: Joi.string().default('nest-authz-example'),
  APP_VERSION: Joi.string().default('1.0.0'),

  // 数据库配置
  DATABASE_TYPE: Joi.string().valid('postgres', 'mysql', 'sqlite').default('postgres'),
  DATABASE_HOST: Joi.string().required(),
  DATABASE_PORT: Joi.number().default(5432),
  DATABASE_USERNAME: Joi.string().required(),
  DATABASE_PASSWORD: Joi.string().required(),
  DATABASE_NAME: Joi.string().required(),
  DATABASE_SYNCHRONIZE: Joi.boolean().default(false),
  DATABASE_LOGGING: Joi.boolean().default(false),
  DATABASE_MAX_CONNECTIONS: Joi.number().default(10),

  // JWT配置
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('1h'),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
  JWT_ISSUER: Joi.string().default('nest-authz-example'),
  JWT_AUDIENCE: Joi.string().default('nest-authz-users'),

  // Casbin配置
  CASBIN_MODEL_PATH: Joi.string().default('model.conf'),
  CASBIN_POLICY_PATH: Joi.string().default('policy.csv'),
  CASBIN_WATCH: Joi.boolean().default(false),

  // 日志配置
  LOG_LEVEL: Joi.string()
    .valid('error', 'warn', 'info', 'debug', 'verbose')
    .default('info'),
  LOG_FILE_ENABLED: Joi.boolean().default(false),
  LOG_FILE_PATH: Joi.string().default('logs/app.log'),

  // CORS配置
  CORS_ORIGIN: Joi.string().default('*'),
  CORS_CREDENTIALS: Joi.boolean().default(true),

  // 安全配置
  RATE_LIMIT_TTL: Joi.number().default(60),
  RATE_LIMIT_MAX: Joi.number().default(100),
  PASSWORD_MIN_LENGTH: Joi.number().default(8),
  PASSWORD_REQUIRE_UPPERCASE: Joi.boolean().default(true),
  PASSWORD_REQUIRE_LOWERCASE: Joi.boolean().default(true),
  PASSWORD_REQUIRE_NUMBER: Joi.boolean().default(true),
  PASSWORD_REQUIRE_SPECIAL: Joi.boolean().default(true),

  // Redis配置（可选）
  REDIS_HOST: Joi.string().optional(),
  REDIS_PORT: Joi.number().optional().default(6379),
  REDIS_PASSWORD: Joi.string().optional(),
  REDIS_DB: Joi.number().optional().default(0),

  // 邮件配置（可选）
  SMTP_HOST: Joi.string().optional(),
  SMTP_PORT: Joi.number().optional(),
  SMTP_USER: Joi.string().optional(),
  SMTP_PASS: Joi.string().optional(),
  SMTP_FROM: Joi.string().optional(),
});
```

#### 1.4 创建配置接口

**`src/config/config.interface.ts`** (新建)
```typescript
/**
 * 应用配置接口
 */
export interface AppConfig {
  nodeEnv: string;
  port: number;
  appName: string;
  appVersion: string;
}

/**
 * 数据库配置接口
 */
export interface DatabaseConfig {
  type: 'postgres' | 'mysql' | 'sqlite';
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  synchronize: boolean;
  logging: boolean;
  maxConnections: number;
}

/**
 * JWT配置接口
 */
export interface JwtConfig {
  secret: string;
  expiresIn: string;
  refreshSecret: string;
  refreshExpiresIn: string;
  issuer: string;
  audience: string;
}

/**
 * Casbin配置接口
 */
export interface CasbinConfig {
  modelPath: string;
  policyPath: string;
  watch: boolean;
}

/**
 * 日志配置接口
 */
export interface LogConfig {
  level: string;
  fileEnabled: boolean;
  filePath: string;
}

/**
 * 安全配置接口
 */
export interface SecurityConfig {
  rateLimitTtl: number;
  rateLimitMax: number;
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSpecial: boolean;
}

/**
 * 完整配置接口
 */
export interface AllConfig {
  app: AppConfig;
  database: DatabaseConfig;
  jwt: JwtConfig;
  casbin: CasbinConfig;
  log: LogConfig;
  security: SecurityConfig;
  cors: {
    origin: string | string[];
    credentials: boolean;
  };
}
```

#### 1.5 重构ConfigService

**`src/services/config.service.ts`** (完整重构)
```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';
import {
  AppConfig,
  DatabaseConfig,
  JwtConfig,
  CasbinConfig,
  LogConfig,
  SecurityConfig,
  AllConfig,
} from '../config/config.interface';

@Injectable()
export class ConfigService {
  constructor(private readonly configService: NestConfigService) {}

  /**
   * 获取应用配置
   */
  get app(): AppConfig {
    return {
      nodeEnv: this.configService.get<string>('NODE_ENV', 'development'),
      port: this.configService.get<number>('PORT', 3000),
      appName: this.configService.get<string>('APP_NAME', 'nest-authz-example'),
      appVersion: this.configService.get<string>('APP_VERSION', '1.0.0'),
    };
  }

  /**
   * 获取数据库配置
   */
  get database(): DatabaseConfig {
    return {
      type: this.configService.get<'postgres' | 'mysql' | 'sqlite'>(
        'DATABASE_TYPE',
        'postgres',
      ),
      host: this.configService.get<string>('DATABASE_HOST'),
      port: this.configService.get<number>('DATABASE_PORT', 5432),
      username: this.configService.get<string>('DATABASE_USERNAME'),
      password: this.configService.get<string>('DATABASE_PASSWORD'),
      database: this.configService.get<string>('DATABASE_NAME'),
      synchronize: this.configService.get<boolean>('DATABASE_SYNCHRONIZE', false),
      logging: this.configService.get<boolean>('DATABASE_LOGGING', false),
      maxConnections: this.configService.get<number>(
        'DATABASE_MAX_CONNECTIONS',
        10,
      ),
    };
  }

  /**
   * 获取JWT配置
   */
  get jwt(): JwtConfig {
    return {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '1h'),
      refreshSecret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      refreshExpiresIn: this.configService.get<string>(
        'JWT_REFRESH_EXPIRES_IN',
        '7d',
      ),
      issuer: this.configService.get<string>(
        'JWT_ISSUER',
        'nest-authz-example',
      ),
      audience: this.configService.get<string>(
        'JWT_AUDIENCE',
        'nest-authz-users',
      ),
    };
  }

  /**
   * 获取Casbin配置
   */
  get casbin(): CasbinConfig {
    return {
      modelPath: this.configService.get<string>('CASBIN_MODEL_PATH', 'model.conf'),
      policyPath: this.configService.get<string>(
        'CASBIN_POLICY_PATH',
        'policy.csv',
      ),
      watch: this.configService.get<boolean>('CASBIN_WATCH', false),
    };
  }

  /**
   * 获取日志配置
   */
  get log(): LogConfig {
    return {
      level: this.configService.get<string>('LOG_LEVEL', 'info'),
      fileEnabled: this.configService.get<boolean>('LOG_FILE_ENABLED', false),
      filePath: this.configService.get<string>('LOG_FILE_PATH', 'logs/app.log'),
    };
  }

  /**
   * 获取安全配置
   */
  get security(): SecurityConfig {
    return {
      rateLimitTtl: this.configService.get<number>('RATE_LIMIT_TTL', 60),
      rateLimitMax: this.configService.get<number>('RATE_LIMIT_MAX', 100),
      passwordMinLength: this.configService.get<number>(
        'PASSWORD_MIN_LENGTH',
        8,
      ),
      passwordRequireUppercase: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_UPPERCASE',
        true,
      ),
      passwordRequireLowercase: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_LOWERCASE',
        true,
      ),
      passwordRequireNumber: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_NUMBER',
        true,
      ),
      passwordRequireSpecial: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_SPECIAL',
        true,
      ),
    };
  }

  /**
   * 获取CORS配置
   */
  get cors() {
    const origin = this.configService.get<string>('CORS_ORIGIN', '*');
    return {
      origin: origin === '*' ? true : origin.split(','),
      credentials: this.configService.get<boolean>('CORS_CREDENTIALS', true),
    };
  }

  /**
   * 获取完整配置
   */
  get all(): AllConfig {
    return {
      app: this.app,
      database: this.database,
      jwt: this.jwt,
      casbin: this.casbin,
      log: this.log,
      security: this.security,
      cors: this.cors,
    };
  }

  /**
   * 环境判断方法
   */
  isDevelopment(): boolean {
    return this.app.nodeEnv === 'development';
  }

  isProduction(): boolean {
    return this.app.nodeEnv === 'production';
  }

  isTest(): boolean {
    return this.app.nodeEnv === 'test';
  }

  isStaging(): boolean {
    return this.app.nodeEnv === 'staging';
  }

  /**
   * 获取原始配置值（用于特殊场景）
   */
  get<T = any>(key: string, defaultValue?: T): T {
    return this.configService.get<T>(key, defaultValue);
  }
}
```

#### 1.6 更新ConfigModule

**`src/config.module.ts`** (完整重构)
```typescript
import { Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { ConfigService } from './services/config.service';
import { configValidationSchema } from './config/config.schema';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        `.env.${process.env.NODE_ENV}.local`,
        `.env.${process.env.NODE_ENV}`,
        '.env.local',
        '.env',
      ],
      validationSchema: configValidationSchema,
      validationOptions: {
        allowUnknown: true,
        abortEarly: false, // 返回所有验证错误
      },
      cache: true, // 缓存配置
    }),
  ],
  providers: [ConfigService],
  exports: [ConfigService],
})
export class ConfigModule {}
```

### 阶段二：多环境配置

#### 2.1 环境变量文件结构

```
.env                    # 默认配置（所有环境共享）
.env.development        # 开发环境
.env.test              # 测试环境
.env.staging           # 预发布环境
.env.production        # 生产环境
.env.local             # 本地覆盖（不提交到版本控制）
```

#### 2.2 创建环境配置示例

**`.env.development`**
```env
NODE_ENV=development
PORT=3000
DATABASE_SYNCHRONIZE=true
DATABASE_LOGGING=true
LOG_LEVEL=debug
CORS_ORIGIN=*
```

**`.env.production`**
```env
NODE_ENV=production
PORT=3000
DATABASE_SYNCHRONIZE=false
DATABASE_LOGGING=false
LOG_LEVEL=info
CORS_ORIGIN=https://yourdomain.com
RATE_LIMIT_MAX=50
```

**`.env.test`**
```env
NODE_ENV=test
PORT=3001
DATABASE_NAME=nest_authz_test
DATABASE_SYNCHRONIZE=true
LOG_LEVEL=error
```

### 阶段三：配置验证增强

#### 3.1 自定义验证器

**`src/config/config.validators.ts`** (新建)
```typescript
import * as Joi from 'joi';

/**
 * 自定义配置验证器
 */
export const customValidators = {
  /**
   * 验证JWT密钥强度
   */
  jwtSecret: (value: string, helpers: Joi.CustomHelpers) => {
    if (value.length < 32) {
      return helpers.error('string.min', { limit: 32 });
    }
    if (!/[A-Z]/.test(value) || !/[a-z]/.test(value) || !/[0-9]/.test(value)) {
      return helpers.message({
        custom: 'JWT密钥必须包含大小写字母和数字',
      });
    }
    return value;
  },

  /**
   * 验证数据库URL格式
   */
  databaseUrl: (value: string, helpers: Joi.CustomHelpers) => {
    const urlPattern = /^postgres:\/\/.+:.+@.+:\d+\/.+$/;
    if (!urlPattern.test(value)) {
      return helpers.message({ custom: '数据库URL格式不正确' });
    }
    return value;
  },
};
```

#### 3.2 配置加载时验证

**`src/config/config.loader.ts`** (新建)
```typescript
import { Logger } from '@nestjs/common';
import { ConfigService } from '../services/config.service';

/**
 * 配置加载器
 * 在应用启动时验证关键配置
 */
export class ConfigLoader {
  private static readonly logger = new Logger(ConfigLoader.name);

  /**
   * 验证关键配置
   */
  static validateCriticalConfig(configService: ConfigService): void {
    const errors: string[] = [];

    // 验证JWT配置
    if (!configService.jwt.secret || configService.jwt.secret.length < 32) {
      errors.push('JWT_SECRET必须至少32个字符');
    }

    if (
      !configService.jwt.refreshSecret ||
      configService.jwt.refreshSecret.length < 32
    ) {
      errors.push('JWT_REFRESH_SECRET必须至少32个字符');
    }

    // 验证数据库配置
    if (!configService.database.host) {
      errors.push('DATABASE_HOST未配置');
    }

    if (!configService.database.username) {
      errors.push('DATABASE_USERNAME未配置');
    }

    // 生产环境特殊检查
    if (configService.isProduction()) {
      if (configService.database.synchronize) {
        errors.push('生产环境不能启用DATABASE_SYNCHRONIZE');
      }

      if (configService.jwt.secret === 'your-super-secret-jwt-key-change-in-production') {
        errors.push('生产环境必须更改JWT_SECRET');
      }
    }

    if (errors.length > 0) {
      this.logger.error('配置验证失败:');
      errors.forEach((error) => this.logger.error(`  - ${error}`));
      throw new Error('配置验证失败，请检查环境变量');
    }

    this.logger.log('配置验证通过');
  }
}
```

#### 3.3 在main.ts中使用

**`src/main.ts`** (添加配置验证)
```typescript
import { ConfigLoader } from './config/config.loader';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  
  // 验证配置
  ConfigLoader.validateCriticalConfig(configService);

  // ... 其他初始化代码
}
```

### 阶段四：敏感信息加密（可选）

#### 4.1 安装加密库

```bash
npm install crypto-js
npm install --save-dev @types/crypto-js
```

#### 4.2 创建加密服务

**`src/services/encryption.service.ts`** (新建)
```typescript
import { Injectable } from '@nestjs/common';
import * as CryptoJS from 'crypto-js';

/**
 * 配置加密服务
 * 用于加密存储敏感配置
 */
@Injectable()
export class EncryptionService {
  private readonly encryptionKey: string;

  constructor() {
    // 从环境变量获取加密密钥
    this.encryptionKey =
      process.env.CONFIG_ENCRYPTION_KEY || 'default-key-change-in-production';
  }

  /**
   * 加密配置值
   */
  encrypt(value: string): string {
    return CryptoJS.AES.encrypt(value, this.encryptionKey).toString();
  }

  /**
   * 解密配置值
   */
  decrypt(encryptedValue: string): string {
    const bytes = CryptoJS.AES.decrypt(encryptedValue, this.encryptionKey);
    return bytes.toString(CryptoJS.enc.Utf8);
  }
}
```

### 阶段五：配置文档

#### 5.1 创建配置说明文档

**`docs/CONFIGURATION.md`** (新建)
```markdown
# 配置说明文档

## 环境变量列表

### 必需配置

| 变量名 | 说明 | 示例 |
|--------|------|------|
| JWT_SECRET | JWT密钥（至少32字符） | your-secret-key-here |
| JWT_REFRESH_SECRET | 刷新令牌密钥 | your-refresh-secret-here |
| DATABASE_HOST | 数据库主机 | localhost |
| DATABASE_USERNAME | 数据库用户名 | postgres |
| DATABASE_PASSWORD | 数据库密码 | password |
| DATABASE_NAME | 数据库名称 | nest_authz |

### 可选配置

[详细配置说明...]
```

## 📋 实施检查清单

### 基础配置
- [ ] 安装 `@nestjs/config` 和 `joi`
- [ ] 创建配置Schema
- [ ] 创建配置接口
- [ ] 重构ConfigService
- [ ] 更新ConfigModule

### 多环境支持
- [ ] 创建 `.env.development`
- [ ] 创建 `.env.production`
- [ ] 创建 `.env.test`
- [ ] 更新 `.gitignore` 排除敏感文件

### 配置验证
- [ ] 实现配置验证Schema
- [ ] 添加启动时配置验证
- [ ] 添加自定义验证器

### 文档
- [ ] 创建配置说明文档
- [ ] 更新README添加配置说明
- [ ] 创建配置示例文件

## 🧪 测试验证

### 配置服务测试

**`src/services/config.service.spec.ts`** (新建)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from './config.service';
import { ConfigModule } from '../config.module';

describe('ConfigService', () => {
  let service: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [ConfigModule],
    }).compile();

    service = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return app config', () => {
    const appConfig = service.app;
    expect(appConfig).toHaveProperty('nodeEnv');
    expect(appConfig).toHaveProperty('port');
  });

  it('should return database config', () => {
    const dbConfig = service.database;
    expect(dbConfig).toHaveProperty('host');
    expect(dbConfig).toHaveProperty('port');
  });

  // 添加更多测试...
});
```

## ⚠️ 注意事项

1. **密钥管理**：生产环境使用密钥管理服务
2. **环境隔离**：确保不同环境配置完全隔离
3. **配置验证**：启动时验证所有必需配置
4. **敏感信息**：不要将敏感配置提交到版本控制
5. **配置变更**：重大配置变更需要文档记录

## 🔄 后续优化

1. 实现配置热更新
2. 集成配置中心（如Consul、etcd）
3. 实现配置版本管理
4. 添加配置变更审计
5. 实现配置加密存储

---

**下一步**：完成配置管理后，继续实施 [测试覆盖方案](./04-TESTING.md)

