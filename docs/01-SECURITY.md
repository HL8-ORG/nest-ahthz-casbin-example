# 安全性优化方案

## 📋 概述

安全性是生产环境应用的基础要求。当前项目存在多个严重的安全隐患，本方案将系统性地解决这些问题，将项目安全等级从演示级别提升到生产级别。

## 🎯 优化目标

1. **消除硬编码密钥**：所有敏感信息通过环境变量管理
2. **密码安全**：实现密码哈希存储和验证
3. **JWT安全增强**：优化JWT配置，增加安全特性
4. **输入验证**：加强输入验证和SQL注入防护
5. **安全头配置**：添加HTTP安全头
6. **日志安全**：避免敏感信息泄露到日志

## 🔍 当前问题分析

### 1. 硬编码密钥问题

**问题位置：**
- `src/app.module.ts:38` - JWT secret硬编码
- `src/services/jwt.strategy.ts:17` - JWT secret硬编码

**风险等级：** 🔴 严重

**影响：**
- 密钥泄露风险
- 无法在不同环境使用不同密钥
- 违反安全最佳实践

### 2. 明文密码存储

**问题位置：**
- `src/services/user.service.ts:174` - 明文密码比较
- `src/fake-data.ts` - 密码以明文形式存储

**风险等级：** 🔴 严重

**影响：**
- 数据库泄露时密码直接暴露
- 无法使用标准密码验证流程
- 违反密码安全规范

### 3. 缺少环境变量管理

**问题：**
- 没有 `.env` 文件
- 没有使用 `@nestjs/config` 模块
- 配置分散在代码中

**风险等级：** 🟡 中等

## 🛠️ 实施方案

### 阶段一：环境变量配置

#### 1.1 安装依赖

```bash
npm install @nestjs/config
npm install --save-dev @types/node
```

#### 1.2 创建环境变量文件

**`.env`** (开发环境)
```env
# 应用配置
NODE_ENV=development
PORT=3000

# JWT配置
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=1h
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-in-production
JWT_REFRESH_EXPIRES_IN=7d

# 数据库配置（后续使用）
DATABASE_TYPE=postgres
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USERNAME=postgres
DATABASE_PASSWORD=postgres
DATABASE_NAME=nest_authz

# Casbin配置
CASBIN_MODEL_PATH=model.conf
CASBIN_POLICY_PATH=policy.csv

# 日志配置
LOG_LEVEL=debug
```

**`.env.example`** (示例文件，提交到版本控制)
```env
# 应用配置
NODE_ENV=development
PORT=3000

# JWT配置
JWT_SECRET=change-me-in-production
JWT_EXPIRES_IN=1h
JWT_REFRESH_SECRET=change-me-in-production
JWT_REFRESH_EXPIRES_IN=7d

# 数据库配置
DATABASE_TYPE=postgres
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USERNAME=postgres
DATABASE_PASSWORD=postgres
DATABASE_NAME=nest_authz

# Casbin配置
CASBIN_MODEL_PATH=model.conf
CASBIN_POLICY_PATH=policy.csv

# 日志配置
LOG_LEVEL=debug
```

**`.env.production`** (生产环境，不提交到版本控制)
```env
NODE_ENV=production
PORT=3000
JWT_SECRET=<从密钥管理系统获取>
JWT_EXPIRES_IN=15m
JWT_REFRESH_SECRET=<从密钥管理系统获取>
JWT_REFRESH_EXPIRES_IN=30d
# ... 其他生产环境配置
```

#### 1.3 更新 ConfigModule

**`src/config.module.ts`** (重构)
```typescript
import { Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { ConfigService } from './services/config.service';
import * as Joi from 'joi';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', `.env.${process.env.NODE_ENV}`, '.env'],
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'production', 'test')
          .default('development'),
        PORT: Joi.number().default(3000),
        JWT_SECRET: Joi.string().required(),
        JWT_EXPIRES_IN: Joi.string().default('1h'),
        JWT_REFRESH_SECRET: Joi.string().required(),
        JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
        DATABASE_TYPE: Joi.string().default('postgres'),
        DATABASE_HOST: Joi.string().default('localhost'),
        DATABASE_PORT: Joi.number().default(5432),
        DATABASE_USERNAME: Joi.string().required(),
        DATABASE_PASSWORD: Joi.string().required(),
        DATABASE_NAME: Joi.string().required(),
        CASBIN_MODEL_PATH: Joi.string().default('model.conf'),
        CASBIN_POLICY_PATH: Joi.string().default('policy.csv'),
        LOG_LEVEL: Joi.string()
          .valid('error', 'warn', 'info', 'debug', 'verbose')
          .default('info'),
      }),
      validationOptions: {
        allowUnknown: true,
        abortEarly: true,
      },
    }),
  ],
  providers: [ConfigService],
  exports: [ConfigService],
})
export class ConfigModule {}
```

**`src/services/config.service.ts`** (重构)
```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class ConfigService {
  constructor(private readonly configService: NestConfigService) {}

  get nodeEnv(): string {
    return this.configService.get<string>('NODE_ENV', 'development');
  }

  get port(): number {
    return this.configService.get<number>('PORT', 3000);
  }

  get jwtSecret(): string {
    return this.configService.get<string>('JWT_SECRET');
  }

  get jwtExpiresIn(): string {
    return this.configService.get<string>('JWT_EXPIRES_IN', '1h');
  }

  get jwtRefreshSecret(): string {
    return this.configService.get<string>('JWT_REFRESH_SECRET');
  }

  get jwtRefreshExpiresIn(): string {
    return this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');
  }

  get databaseConfig() {
    return {
      type: this.configService.get<string>('DATABASE_TYPE', 'postgres'),
      host: this.configService.get<string>('DATABASE_HOST', 'localhost'),
      port: this.configService.get<number>('DATABASE_PORT', 5432),
      username: this.configService.get<string>('DATABASE_USERNAME'),
      password: this.configService.get<string>('DATABASE_PASSWORD'),
      database: this.configService.get<string>('DATABASE_NAME'),
    };
  }

  async getAuthConfig() {
    return {
      model: this.configService.get<string>('CASBIN_MODEL_PATH', 'model.conf'),
      policy: this.configService.get<string>('CASBIN_POLICY_PATH', 'policy.csv'),
    };
  }

  get logLevel(): string {
    return this.configService.get<string>('LOG_LEVEL', 'info');
  }

  isDevelopment(): boolean {
    return this.nodeEnv === 'development';
  }

  isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  isTest(): boolean {
    return this.nodeEnv === 'test';
  }
}
```

**注意：** 需要安装 `joi` 用于配置验证：
```bash
npm install joi
npm install --save-dev @types/joi
```

### 阶段二：JWT配置优化

#### 2.1 更新 AppModule

**`src/app.module.ts`** (部分更新)
```typescript
import { ConfigService } from './services/config.service';

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.jwtSecret,
        signOptions: {
          expiresIn: configService.jwtExpiresIn,
          issuer: 'nest-authz-example',
          audience: 'nest-authz-users',
        },
      }),
      inject: [ConfigService],
    }),
    // ... 其他模块
  ],
  // ...
})
export class AppModule {}
```

#### 2.2 更新 JwtStrategy

**`src/services/jwt.strategy.ts`** (重构)
```typescript
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from './config.service';
import { AuthService } from './auth.service';
import { JwtPayload } from '../interfaces';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly authSrv: AuthService,
    private readonly configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: configService.jwtSecret,
      ignoreExpiration: false,
      issuer: 'nest-authz-example',
      audience: 'nest-authz-users',
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.authSrv.validateJwt(payload);

    if (!user) {
      throw new UnauthorizedException('Invalid token or user not found');
    }

    return user;
  }
}
```

### 阶段三：密码加密实现

#### 3.1 安装依赖

```bash
npm install bcrypt
npm install --save-dev @types/bcrypt
```

#### 3.2 创建密码工具服务

**`src/services/password.service.ts`** (新建)
```typescript
import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

/**
 * 密码加密和验证服务
 */
@Injectable()
export class PasswordService {
  private readonly saltRounds = 10;

  /**
   * 对明文密码进行哈希加密
   *
   * @param plainPassword - 明文密码
   * @returns 哈希后的密码
   */
  async hashPassword(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, this.saltRounds);
  }

  /**
   * 验证密码是否匹配
   *
   * @param plainPassword - 明文密码
   * @param hashedPassword - 哈希后的密码
   * @returns 是否匹配
   */
  async comparePassword(
    plainPassword: string,
    hashedPassword: string,
  ): Promise<boolean> {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  /**
   * 验证密码强度
   *
   * @param password - 待验证的密码
   * @returns 验证结果和错误信息
   */
  validatePasswordStrength(password: string): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (password.length < 8) {
      errors.push('密码长度至少8位');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('密码必须包含至少一个大写字母');
    }

    if (!/[a-z]/.test(password)) {
      errors.push('密码必须包含至少一个小写字母');
    }

    if (!/[0-9]/.test(password)) {
      errors.push('密码必须包含至少一个数字');
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('密码必须包含至少一个特殊字符');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
```

#### 3.3 更新 UserService

**`src/services/user.service.ts`** (部分更新)
```typescript
import { PasswordService } from './password.service';

@Injectable()
export class UserService implements CoreRBACUser {
  constructor(
    private readonly authzSrv: AuthZRBACService,
    private readonly passwordService: PasswordService, // 注入密码服务
  ) {}

  async addUser(user: User) {
    const isExist = await this.exists(user.username);
    if (isExist) {
      throw new BadRequestException(
        `The user ${user.username} is already exists.`,
      );
    }

    // 加密密码
    const hashedPassword = await this.passwordService.hashPassword(
      user.password,
    );
    const userWithHashedPassword = {
      ...user,
      password: hashedPassword,
    };

    users.push(userWithHashedPassword);
  }

  async verifyCredentials(
    username: string,
    password: string,
  ): Promise<User | null> {
    const user = await this.findByUserName(username);

    if (!user) {
      return null;
    }

    // 使用bcrypt验证密码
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

#### 3.4 更新注册DTO

**`src/dto/register.input.ts`** (增强验证)
```typescript
import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  MinLength,
  Matches,
  IsNotEmpty,
} from 'class-validator';

export class RegisterInput {
  @ApiProperty({
    minLength: 3,
    maxLength: 20,
    example: 'alice',
    description: '用户名，3-20个字符',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  username: string;

  @ApiProperty({
    minLength: 8,
    example: 'Password123!',
    description: '密码，至少8位，包含大小写字母、数字和特殊字符',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/,
    {
      message:
        '密码必须包含至少一个大写字母、一个小写字母、一个数字和一个特殊字符',
    },
  )
  password: string;
}
```

### 阶段四：安全头配置

#### 4.1 安装依赖

```bash
npm install helmet
```

#### 4.2 更新 main.ts

**`src/main.ts`** (添加安全头)
```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import * as helmet from 'helmet';
import { ConfigService } from './services/config.service';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 获取配置服务
  const configService = app.get(ConfigService);

  // 安全头配置
  app.use(helmet());

  // CORS配置
  app.enableCors({
    origin: configService.isDevelopment()
      ? true
      : ['https://yourdomain.com'],
    credentials: true,
  });

  // 全局验证管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // 自动过滤未定义的属性
      forbidNonWhitelisted: true, // 禁止未定义的属性
      transform: true, // 自动类型转换
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger配置
  const options = new DocumentBuilder()
    .setTitle('nest-authz example')
    .setDescription('An nestjs-authz example demonstrating its usage')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth', // 这个名称用于在控制器中引用
    )
    .build();

  const document = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup('api', app, document);

  await app.listen(configService.port);
}
bootstrap();
```

### 阶段五：输入验证增强

#### 5.1 更新所有DTO

确保所有DTO都使用 `class-validator` 进行验证：

**`src/dto/login.input.ts`** (增强)
```typescript
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';

export class LoginInput {
  @ApiProperty({
    minLength: 3,
    maxLength: 20,
    example: 'bob',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(20)
  username: string;

  @ApiProperty({
    minLength: 6,
    maxLength: 100,
    example: 'password',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  @MaxLength(100)
  password: string;
}
```

### 阶段六：日志安全

#### 6.1 创建安全日志服务

**`src/services/logger.service.ts`** (新建)
```typescript
import { Injectable, LoggerService } from '@nestjs/common';
import { ConfigService } from './config.service';

/**
 * 安全日志服务
 * 自动过滤敏感信息
 */
@Injectable()
export class SafeLoggerService implements LoggerService {
  private readonly logger = new Logger();

  constructor(private readonly configService: ConfigService) {}

  private sanitize(message: any): any {
    if (typeof message === 'string') {
      // 移除可能的密码、token等敏感信息
      return message
        .replace(/password["\s:=]+[^,\s}]+/gi, 'password: ***')
        .replace(/token["\s:=]+[^,\s}]+/gi, 'token: ***')
        .replace(/secret["\s:=]+[^,\s}]+/gi, 'secret: ***');
    }
    if (typeof message === 'object' && message !== null) {
      const sanitized = { ...message };
      // 移除敏感字段
      delete sanitized.password;
      delete sanitized.token;
      delete sanitized.secret;
      delete sanitized.accessToken;
      delete sanitized.refreshToken;
      return sanitized;
    }
    return message;
  }

  log(message: any, context?: string) {
    this.logger.log(this.sanitize(message), context);
  }

  error(message: any, trace?: string, context?: string) {
    this.logger.error(this.sanitize(message), trace, context);
  }

  warn(message: any, context?: string) {
    this.logger.warn(this.sanitize(message), context);
  }

  debug(message: any, context?: string) {
    if (this.configService.isDevelopment()) {
      this.logger.debug(this.sanitize(message), context);
    }
  }

  verbose(message: any, context?: string) {
    if (this.configService.isDevelopment()) {
      this.logger.verbose(this.sanitize(message), context);
    }
  }
}
```

## 📋 实施检查清单

### 环境配置
- [ ] 安装 `@nestjs/config` 和 `joi`
- [ ] 创建 `.env` 文件
- [ ] 创建 `.env.example` 文件
- [ ] 更新 `.gitignore` 确保 `.env` 不被提交
- [ ] 更新 `ConfigModule` 使用环境变量
- [ ] 更新 `ConfigService` 提供类型安全的配置访问

### JWT安全
- [ ] 移除所有硬编码的JWT密钥
- [ ] 更新 `AppModule` 使用 `JwtModule.registerAsync`
- [ ] 更新 `JwtStrategy` 从配置读取密钥
- [ ] 添加JWT issuer和audience验证
- [ ] 配置合理的token过期时间

### 密码安全
- [ ] 安装 `bcrypt`
- [ ] 创建 `PasswordService`
- [ ] 更新 `UserService.addUser` 加密密码
- [ ] 更新 `UserService.verifyCredentials` 使用bcrypt验证
- [ ] 更新注册DTO添加密码强度验证
- [ ] 更新所有测试数据使用哈希密码

### 安全头
- [ ] 安装 `helmet`
- [ ] 在 `main.ts` 中配置helmet
- [ ] 配置CORS策略
- [ ] 添加全局验证管道

### 输入验证
- [ ] 为所有DTO添加验证装饰器
- [ ] 确保敏感输入被正确验证
- [ ] 添加SQL注入防护（数据库集成后）

### 日志安全
- [ ] 创建 `SafeLoggerService`
- [ ] 确保敏感信息不被记录
- [ ] 配置日志级别

## 🧪 测试验证

### 单元测试

**`src/services/password.service.spec.ts`** (新建)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { PasswordService } from './password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PasswordService],
    }).compile();

    service = module.get<PasswordService>(PasswordService);
  });

  it('should hash password', async () => {
    const password = 'TestPassword123!';
    const hash = await service.hashPassword(password);
    expect(hash).toBeDefined();
    expect(hash).not.toBe(password);
    expect(hash.length).toBeGreaterThan(50);
  });

  it('should verify correct password', async () => {
    const password = 'TestPassword123!';
    const hash = await service.hashPassword(password);
    const isValid = await service.comparePassword(password, hash);
    expect(isValid).toBe(true);
  });

  it('should reject incorrect password', async () => {
    const password = 'TestPassword123!';
    const wrongPassword = 'WrongPassword123!';
    const hash = await service.hashPassword(password);
    const isValid = await service.comparePassword(wrongPassword, hash);
    expect(isValid).toBe(false);
  });

  it('should validate password strength', () => {
    const weakPassword = 'weak';
    const strongPassword = 'StrongPassword123!';

    const weakResult = service.validatePasswordStrength(weakPassword);
    expect(weakResult.valid).toBe(false);
    expect(weakResult.errors.length).toBeGreaterThan(0);

    const strongResult = service.validatePasswordStrength(strongPassword);
    expect(strongResult.valid).toBe(true);
    expect(strongResult.errors.length).toBe(0);
  });
});
```

## 📊 安全改进效果

| 安全项 | 优化前 | 优化后 | 改进 |
|--------|--------|--------|------|
| 密钥管理 | 硬编码 | 环境变量 | ✅ 100% |
| 密码存储 | 明文 | bcrypt哈希 | ✅ 100% |
| 密码验证 | 明文比较 | bcrypt验证 | ✅ 100% |
| 输入验证 | 部分 | 全面验证 | ✅ 80% |
| 安全头 | 无 | Helmet | ✅ 100% |
| 日志安全 | 无过滤 | 敏感信息过滤 | ✅ 100% |

## ⚠️ 注意事项

1. **密钥管理**：生产环境应使用密钥管理服务（如AWS Secrets Manager、HashiCorp Vault）
2. **密码策略**：根据业务需求调整密码强度要求
3. **JWT过期时间**：生产环境建议使用较短的过期时间（15分钟），配合刷新令牌
4. **环境变量**：确保 `.env` 文件不被提交到版本控制系统
5. **密钥轮换**：定期轮换JWT密钥，确保系统安全

## 🔄 后续优化

1. 实现刷新令牌机制
2. 添加登录失败次数限制
3. 实现账户锁定机制
4. 添加双因素认证（2FA）
5. 实现密码重置功能
6. 添加安全审计日志

---

**下一步**：完成安全性优化后，继续实施 [数据持久化方案](./02-DATABASE.md)

