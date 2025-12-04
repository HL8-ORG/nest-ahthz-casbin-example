# 测试覆盖方案

## 📋 概述

完善的测试覆盖是保证代码质量和系统稳定性的关键。本方案将建立全面的测试体系，包括单元测试、集成测试、E2E测试，并设定明确的覆盖率目标。

## 🎯 优化目标

1. **单元测试覆盖**：核心业务逻辑100%覆盖
2. **集成测试**：关键流程端到端验证
3. **E2E测试**：主要API接口完整测试
4. **测试工具链**：完善的测试工具和配置
5. **覆盖率监控**：持续监控测试覆盖率
6. **测试性能**：优化测试执行速度

## 🔍 当前问题分析

### 1. 测试覆盖不足

**问题：**
- 只有少量基础测试
- 缺少服务层测试
- 缺少控制器测试
- 缺少DTO验证测试

**风险等级：** 🟡 中等

### 2. 测试工具配置不完善

**问题：**
- 测试配置分散
- 缺少测试工具
- 没有覆盖率报告

**风险等级：** 🟢 轻微

## 🛠️ 实施方案

### 阶段一：测试工具链完善

#### 1.1 安装测试依赖

```bash
# 核心测试框架（已安装）
# jest @nestjs/testing

# 测试工具增强
npm install --save-dev jest-mock-extended
npm install --save-dev @faker-js/faker
npm install --save-dev ts-mockito

# 覆盖率工具
npm install --save-dev @jest/coverage
```

#### 1.2 更新Jest配置

**`jest.config.js`** (根目录，新建或更新)
```javascript
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: [
    '**/*.(t|j)s',
    '!**/*.spec.ts',
    '!**/*.interface.ts',
    '!**/*.dto.ts',
    '!**/*.entity.ts',
    '!**/main.ts',
    '!**/index.ts',
  ],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^src/(.*)$': '<rootDir>/$1',
  },
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  setupFilesAfterEnv: ['<rootDir>/../test/setup.ts'],
};
```

#### 1.3 创建测试工具

**`test/utils/test-helpers.ts`** (新建)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AppModule } from '../../src/app.module';

/**
 * 创建测试应用实例
 */
export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.init();
  return app;
}

/**
 * 创建测试模块
 */
export async function createTestModule(providers: any[]) {
  return Test.createTestingModule({
    providers,
  }).compile();
}
```

**`test/setup.ts`** (新建)
```typescript
// 全局测试配置
beforeEach(() => {
  // 重置所有mock
  jest.clearAllMocks();
});

// 设置超时时间
jest.setTimeout(10000);
```

### 阶段二：单元测试

#### 2.1 服务层测试

**`src/services/auth.service.spec.ts`** (新建)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UserService } from './user.service';
import { User } from '../entities/user.entity';

describe('AuthService', () => {
  let service: AuthService;
  let userService: jest.Mocked<UserService>;
  let jwtService: jest.Mocked<JwtService>;

  const mockUser: User = {
    id: '1',
    username: 'testuser',
    password: 'hashedPassword',
    email: 'test@example.com',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as User;

  beforeEach(async () => {
    const mockUserService = {
      verifyCredentials: jest.fn(),
      findById: jest.fn(),
    };

    const mockJwtService = {
      sign: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UserService,
          useValue: mockUserService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    userService = module.get(UserService);
    jwtService = module.get(JwtService);
  });

  describe('login', () => {
    it('should return access token when credentials are valid', async () => {
      userService.verifyCredentials.mockResolvedValue(mockUser);
      jwtService.sign.mockReturnValue('mock-token');

      const result = await service.login('testuser', 'password');

      expect(result).toEqual({
        userId: '1',
        accessToken: 'mock-token',
      });
      expect(userService.verifyCredentials).toHaveBeenCalledWith(
        'testuser',
        'password',
      );
      expect(jwtService.sign).toHaveBeenCalledWith({
        id: '1',
        username: 'testuser',
      });
    });

    it('should throw UnauthorizedException when credentials are invalid', async () => {
      userService.verifyCredentials.mockResolvedValue(null);

      await expect(
        service.login('testuser', 'wrongpassword'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('validateJwt', () => {
    it('should return user when payload is valid', async () => {
      const payload = { id: '1', username: 'testuser' };
      userService.findById.mockResolvedValue(mockUser);

      const result = await service.validateJwt(payload);

      expect(result).toEqual(mockUser);
      expect(userService.findById).toHaveBeenCalledWith('1');
    });

    it('should return null when user not found', async () => {
      const payload = { id: '1', username: 'testuser' };
      userService.findById.mockResolvedValue(null);

      const result = await service.validateJwt(payload);

      expect(result).toBeNull();
    });
  });

  describe('register', () => {
    it('should register new user', async () => {
      const newUser = { username: 'newuser', password: 'password' } as User;
      userService.addUser = jest.fn().mockResolvedValue(newUser);

      await service.register(newUser);

      expect(userService.addUser).toHaveBeenCalledWith(newUser);
    });
  });
});
```

**`src/services/user.service.spec.ts`** (完善)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import { EntityRepository, EntityManager } from '@mikro-orm/core';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { UserService } from './user.service';
import { User } from '../entities/user.entity';
import { AuthZRBACService } from 'nest-authz';
import { PasswordService } from './password.service';

describe('UserService', () => {
  let service: UserService;
  let repository: jest.Mocked<EntityRepository<User>>;
  let em: jest.Mocked<EntityManager>;
  let authzService: jest.Mocked<AuthZRBACService>;
  let passwordService: jest.Mocked<PasswordService>;

  const mockUser: User = {
    id: '1',
    username: 'testuser',
    password: 'hashedPassword',
    email: 'test@example.com',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as User;

  beforeEach(async () => {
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
    repository = module.get(getRepositoryToken(User));
    em = module.get(EntityManager);
    authzService = module.get(AuthZRBACService);
    passwordService = module.get(PasswordService);
  });

  describe('addUser', () => {
    it('should add new user with hashed password', async () => {
      const userData = {
        username: 'newuser',
        password: 'plainPassword',
      };

      repository.findOne.mockResolvedValue(null);
      repository.create.mockReturnValue(mockUser);
      em.persistAndFlush.mockResolvedValue(undefined);
      passwordService.hashPassword.mockResolvedValue('hashedPassword');

      const result = await service.addUser(userData);

      expect(passwordService.hashPassword).toHaveBeenCalledWith('plainPassword');
      expect(em.persistAndFlush).toHaveBeenCalled();
    });

    it('should throw BadRequestException when user exists', async () => {
      repository.findOne.mockResolvedValue(mockUser);

      await expect(
        service.addUser({ username: 'testuser', password: 'password' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('verifyCredentials', () => {
    it('should return user when credentials are correct', async () => {
      repository.findOne.mockResolvedValue(mockUser);
      passwordService.comparePassword.mockResolvedValue(true);

      const result = await service.verifyCredentials('testuser', 'password');

      expect(result).toEqual(mockUser);
      expect(passwordService.comparePassword).toHaveBeenCalledWith(
        'password',
        'hashedPassword',
      );
    });

    it('should return null when user not found', async () => {
      repository.findOne.mockResolvedValue(null);

      const result = await service.verifyCredentials('testuser', 'password');

      expect(result).toBeNull();
    });

    it('should return null when password is incorrect', async () => {
      repository.findOne.mockResolvedValue(mockUser);
      passwordService.comparePassword.mockResolvedValue(false);

      const result = await service.verifyCredentials('testuser', 'wrongpassword');

      expect(result).toBeNull();
    });
  });

  // 添加更多测试用例...
});
```

#### 2.2 控制器测试

**`src/controllers/auth.controller.spec.ts`** (新建)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from '../services/auth.service';
import { LoginInput, RegisterInput } from '../dto';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;

  beforeEach(async () => {
    const mockAuthService = {
      login: jest.fn(),
      register: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get(AuthService);
  });

  describe('login', () => {
    it('should return access token', async () => {
      const loginInput: LoginInput = {
        username: 'testuser',
        password: 'password',
      };

      const expectedResult = {
        userId: '1',
        accessToken: 'mock-token',
      };

      authService.login.mockResolvedValue(expectedResult);

      const result = await controller.login(loginInput);

      expect(result).toEqual(expectedResult);
      expect(authService.login).toHaveBeenCalledWith(
        'testuser',
        'password',
      );
    });
  });

  describe('register', () => {
    it('should register new user', async () => {
      const registerInput: RegisterInput = {
        username: 'newuser',
        password: 'Password123!',
      };

      authService.register.mockResolvedValue(undefined);

      await controller.register(registerInput);

      expect(authService.register).toHaveBeenCalled();
    });
  });
});
```

#### 2.3 DTO验证测试

**`src/dto/register.input.spec.ts`** (新建)
```typescript
import { validate } from 'class-validator';
import { RegisterInput } from './register.input';

describe('RegisterInput', () => {
  it('should pass validation with valid data', async () => {
    const input = new RegisterInput();
    input.username = 'testuser';
    input.password = 'Password123!';

    const errors = await validate(input);
    expect(errors.length).toBe(0);
  });

  it('should fail validation with short username', async () => {
    const input = new RegisterInput();
    input.username = 'ab';
    input.password = 'Password123!';

    const errors = await validate(input);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail validation with weak password', async () => {
    const input = new RegisterInput();
    input.username = 'testuser';
    input.password = 'weak';

    const errors = await validate(input);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail validation with missing fields', async () => {
    const input = new RegisterInput();

    const errors = await validate(input);
    expect(errors.length).toBeGreaterThan(0);
  });
});
```

### 阶段三：集成测试

#### 3.1 数据库集成测试

**`test/integration/user.integration.spec.ts`** (新建)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { UserService } from '../../src/services/user.service';
import { User } from '../../src/entities/user.entity';
import { PasswordService } from '../../src/services/password.service';

describe('UserService Integration', () => {
  let module: TestingModule;
  let userService: UserService;
  let passwordService: PasswordService;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        MikroOrmModule.forRoot({
          type: 'sqlite',
          dbName: ':memory:',
          entities: [User],
          allowGlobalContext: true,
        }),
        MikroOrmModule.forFeature([User]),
      ],
      providers: [UserService, PasswordService],
    }).compile();

    userService = module.get<UserService>(UserService);
    passwordService = module.get<PasswordService>(PasswordService);
  });

  afterAll(async () => {
    await module.close();
  });

  it('should create and find user', async () => {
    const userData = {
      username: 'integrationtest',
      password: 'Password123!',
    };

    const user = await userService.addUser(userData);
    expect(user.id).toBeDefined();
    expect(user.username).toBe('integrationtest');

    const found = await userService.findByUserName('integrationtest');
    expect(found).toBeDefined();
    expect(found.username).toBe('integrationtest');
  });

  it('should verify credentials correctly', async () => {
    const userData = {
      username: 'credtest',
      password: 'Password123!',
    };

    await userService.addUser(userData);

    const user = await userService.verifyCredentials('credtest', 'Password123!');
    expect(user).toBeDefined();
    expect(user.username).toBe('credtest');

    const invalid = await userService.verifyCredentials('credtest', 'wrong');
    expect(invalid).toBeNull();
  });
});
```

### 阶段四：E2E测试完善

#### 4.1 认证流程E2E测试

**`test/app.e2e-spec.ts`** (完善)
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health Check', () => {
    it('/ (GET)', () => {
      return request(app.getHttpServer())
        .get('/')
        .expect(200)
        .expect('Hello World!');
    });
  });

  describe('Authentication', () => {
    it('should register new user', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send({
          username: 'e2etest',
          password: 'Password123!',
        })
        .expect(201);
    });

    it('should login with valid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          username: 'e2etest',
          password: 'Password123!',
        })
        .expect(200);

      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('userId');
      accessToken = response.body.accessToken;
    });

    it('should reject login with invalid credentials', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          username: 'e2etest',
          password: 'wrongpassword',
        })
        .expect(401);
    });
  });

  describe('Protected Routes', () => {
    it('should access protected route with valid token', () => {
      return request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    });

    it('should reject access without token', () => {
      return request(app.getHttpServer())
        .get('/users/me')
        .expect(401);
    });

    it('should reject access with invalid token', () => {
      return request(app.getHttpServer())
        .get('/users/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });
  });

  describe('Authorization', () => {
    it('should allow superuser to read users list', async () => {
      // 先登录superuser
      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          username: 'alice', // 假设alice是superuser
          password: 'password',
        });

      const token = loginResponse.body.accessToken;

      return request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
    });

    it('should deny guest user to read users list', async () => {
      // 先登录guest
      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          username: 'bob', // 假设bob是guest
          password: 'password',
        });

      const token = loginResponse.body.accessToken;

      return request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });
  });
});
```

### 阶段五：测试覆盖率

#### 5.1 覆盖率配置

**`package.json`** (添加脚本)
```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "test:cov:html": "jest --coverage --coverageReporters=html",
    "test:unit": "jest --testPathPattern=spec.ts",
    "test:e2e": "jest --config ./test/jest-e2e.json",
    "test:ci": "jest --coverage --ci --maxWorkers=2"
  }
}
```

#### 5.2 覆盖率报告

运行测试后查看覆盖率：
```bash
npm run test:cov
```

覆盖率报告会显示：
- 语句覆盖率
- 分支覆盖率
- 函数覆盖率
- 行覆盖率

## 📋 实施检查清单

### 测试工具
- [ ] 更新Jest配置
- [ ] 创建测试工具函数
- [ ] 配置测试环境

### 单元测试
- [ ] 服务层测试（AuthService, UserService等）
- [ ] 控制器测试
- [ ] DTO验证测试
- [ ] 工具类测试

### 集成测试
- [ ] 数据库集成测试
- [ ] 服务间集成测试
- [ ] 第三方服务集成测试

### E2E测试
- [ ] 认证流程测试
- [ ] 授权流程测试
- [ ] API端点测试
- [ ] 错误处理测试

### 覆盖率
- [ ] 配置覆盖率阈值
- [ ] 生成覆盖率报告
- [ ] 集成到CI/CD

## 🧪 测试最佳实践

### 1. 测试命名

```typescript
describe('ServiceName', () => {
  describe('methodName', () => {
    it('should do something when condition', () => {
      // 测试代码
    });
  });
});
```

### 2. AAA模式

```typescript
it('should return user when found', async () => {
  // Arrange - 准备
  const userId = '1';
  mockRepository.findOne.mockResolvedValue(mockUser);

  // Act - 执行
  const result = await service.findById(userId);

  // Assert - 断言
  expect(result).toEqual(mockUser);
});
```

### 3. Mock使用

```typescript
// 使用jest.fn()创建mock
const mockFn = jest.fn();

// 使用jest.mock() mock模块
jest.mock('../services/user.service');

// 使用jest.spyOn() spy现有方法
const spy = jest.spyOn(service, 'method');
```

## 📊 覆盖率目标

| 模块 | 目标覆盖率 | 当前覆盖率 |
|------|-----------|-----------|
| Services | 90% | ~30% |
| Controllers | 85% | ~20% |
| DTOs | 100% | 0% |
| Utils | 100% | 0% |
| 整体 | 80% | ~25% |

## ⚠️ 注意事项

1. **测试隔离**：每个测试应该独立，不依赖其他测试
2. **Mock数据**：使用真实的数据结构，但可以简化
3. **测试速度**：单元测试应该快速执行
4. **测试维护**：测试代码也需要维护，保持简洁
5. **覆盖率陷阱**：高覆盖率不等于高质量，关注测试质量

## 🔄 后续优化

1. 添加性能测试
2. 添加负载测试
3. 添加安全测试
4. 集成测试报告到CI/CD
5. 实现测试数据管理

---

**下一步**：完成测试覆盖后，继续实施 [错误处理方案](./05-ERROR-HANDLING.md)

