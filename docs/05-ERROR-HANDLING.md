# 错误处理方案

## 📋 概述

统一的错误处理机制能够提供更好的用户体验、便于问题排查和系统监控。本方案将建立完善的错误处理体系，包括全局异常过滤器、统一错误响应格式、错误日志记录等。

## 🎯 优化目标

1. **统一错误响应**：所有错误返回统一的格式
2. **全局异常处理**：捕获所有未处理的异常
3. **错误分类**：区分业务错误、系统错误、验证错误
4. **错误日志**：记录详细的错误信息用于排查
5. **用户友好**：向用户返回友好的错误消息
6. **错误监控**：集成错误监控服务（可选）

## 🔍 当前问题分析

### 1. 错误响应不统一

**问题：**
- 不同错误返回格式不一致
- 缺少错误码
- 错误消息不够友好

**风险等级：** 🟡 中等

### 2. 缺少全局异常处理

**问题：**
- 未捕获的异常直接暴露给客户端
- 生产环境可能泄露敏感信息
- 缺少统一的错误处理逻辑

**风险等级：** 🟡 中等

## 🛠️ 实施方案

### 阶段一：错误响应格式定义

#### 1.1 创建错误响应接口

**`src/common/interfaces/error-response.interface.ts`** (新建)
```typescript
/**
 * 统一错误响应接口
 */
export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
    path: string;
    statusCode: number;
  };
}

/**
 * 成功响应接口
 */
export interface SuccessResponse<T = any> {
  success: true;
  data: T;
  message?: string;
  timestamp: string;
}
```

#### 1.2 创建错误码枚举

**`src/common/enums/error-code.enum.ts`** (新建)
```typescript
/**
 * 错误码枚举
 */
export enum ErrorCode {
  // 通用错误 1000-1999
  INTERNAL_SERVER_ERROR = '1000',
  VALIDATION_ERROR = '1001',
  UNAUTHORIZED = '1002',
  FORBIDDEN = '1003',
  NOT_FOUND = '1004',
  BAD_REQUEST = '1005',

  // 认证错误 2000-2999
  INVALID_CREDENTIALS = '2001',
  TOKEN_EXPIRED = '2002',
  TOKEN_INVALID = '2003',
  TOKEN_MISSING = '2004',
  USER_NOT_FOUND = '2005',
  USER_ALREADY_EXISTS = '2006',
  PASSWORD_TOO_WEAK = '2007',

  // 授权错误 3000-3999
  INSUFFICIENT_PERMISSIONS = '3001',
  ROLE_NOT_FOUND = '3002',
  PERMISSION_DENIED = '3003',

  // 数据库错误 4000-4999
  DATABASE_ERROR = '4001',
  DUPLICATE_ENTRY = '4002',
  FOREIGN_KEY_CONSTRAINT = '4003',

  // 业务错误 5000-5999
  RESOURCE_NOT_FOUND = '5001',
  OPERATION_FAILED = '5002',
}
```

#### 1.3 创建业务异常类

**`src/common/exceptions/business.exception.ts`** (新建)
```typescript
import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../enums/error-code.enum';

/**
 * 业务异常基类
 */
export class BusinessException extends HttpException {
  constructor(
    public readonly errorCode: ErrorCode,
    message: string,
    statusCode: HttpStatus = HttpStatus.BAD_REQUEST,
    public readonly details?: any,
  ) {
    super(
      {
        errorCode,
        message,
        details,
      },
      statusCode,
    );
  }
}

/**
 * 未授权异常
 */
export class UnauthorizedException extends BusinessException {
  constructor(message: string = '未授权访问', details?: any) {
    super(ErrorCode.UNAUTHORIZED, message, HttpStatus.UNAUTHORIZED, details);
  }
}

/**
 * 禁止访问异常
 */
export class ForbiddenException extends BusinessException {
  constructor(message: string = '禁止访问', details?: any) {
    super(ErrorCode.FORBIDDEN, message, HttpStatus.FORBIDDEN, details);
  }
}

/**
 * 资源未找到异常
 */
export class NotFoundException extends BusinessException {
  constructor(message: string = '资源未找到', details?: any) {
    super(ErrorCode.NOT_FOUND, message, HttpStatus.NOT_FOUND, details);
  }
}

/**
 * 验证异常
 */
export class ValidationException extends BusinessException {
  constructor(message: string = '验证失败', details?: any) {
    super(ErrorCode.VALIDATION_ERROR, message, HttpStatus.BAD_REQUEST, details);
  }
}
```

### 阶段二：全局异常过滤器

#### 2.1 创建全局异常过滤器

**`src/common/filters/http-exception.filter.ts`** (新建)
```typescript
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ErrorCode } from '../enums/error-code.enum';
import { ErrorResponse } from '../interfaces/error-response.interface';

/**
 * 全局HTTP异常过滤器
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status: number;
    let errorCode: string;
    let message: string;
    let details: any;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const responseObj = exceptionResponse as any;
        errorCode = responseObj.errorCode || this.getErrorCodeByStatus(status);
        message = responseObj.message || exception.message;
        details = responseObj.details;
      } else {
        errorCode = this.getErrorCodeByStatus(status);
        message = exceptionResponse as string || exception.message;
      }
    } else {
      // 未预期的异常
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      errorCode = ErrorCode.INTERNAL_SERVER_ERROR;
      message = '服务器内部错误';
      details = process.env.NODE_ENV === 'development' 
        ? (exception as Error).message 
        : undefined;

      // 记录未预期的异常
      this.logger.error(
        `Unexpected error: ${(exception as Error).message}`,
        (exception as Error).stack,
        `${request.method} ${request.url}`,
      );
    }

    const errorResponse: ErrorResponse = {
      success: false,
      error: {
        code: errorCode,
        message,
        details,
        timestamp: new Date().toISOString(),
        path: request.url,
        statusCode: status,
      },
    };

    // 记录错误日志
    this.logger.error(
      `${request.method} ${request.url} - ${status} - ${message}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).json(errorResponse);
  }

  /**
   * 根据HTTP状态码获取错误码
   */
  private getErrorCodeByStatus(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return ErrorCode.BAD_REQUEST;
      case HttpStatus.UNAUTHORIZED:
        return ErrorCode.UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return ErrorCode.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return ErrorCode.NOT_FOUND;
      case HttpStatus.INTERNAL_SERVER_ERROR:
        return ErrorCode.INTERNAL_SERVER_ERROR;
      default:
        return ErrorCode.INTERNAL_SERVER_ERROR;
    }
  }
}
```

#### 2.2 创建验证异常过滤器

**`src/common/filters/validation-exception.filter.ts`** (新建)
```typescript
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  BadRequestException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ValidationError } from 'class-validator';
import { ErrorCode } from '../enums/error-code.enum';
import { ErrorResponse } from '../interfaces/error-response.interface';

/**
 * 验证异常过滤器
 * 专门处理class-validator的验证错误
 */
@Catch(BadRequestException)
export class ValidationExceptionFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const exceptionResponse = exception.getResponse() as any;

    // 检查是否是验证错误
    if (Array.isArray(exceptionResponse.message)) {
      const validationErrors = this.formatValidationErrors(
        exceptionResponse.message,
      );

      const errorResponse: ErrorResponse = {
        success: false,
        error: {
          code: ErrorCode.VALIDATION_ERROR,
          message: '请求参数验证失败',
          details: validationErrors,
          timestamp: new Date().toISOString(),
          path: request.url,
          statusCode: 400,
        },
      };

      return response.status(400).json(errorResponse);
    }

    // 非验证错误，使用默认处理
    const errorResponse: ErrorResponse = {
      success: false,
      error: {
        code: ErrorCode.BAD_REQUEST,
        message: exceptionResponse.message || exception.message,
        timestamp: new Date().toISOString(),
        path: request.url,
        statusCode: 400,
      },
    };

    response.status(400).json(errorResponse);
  }

  /**
   * 格式化验证错误
   */
  private formatValidationErrors(
    messages: string[],
  ): Array<{ field: string; message: string }> {
    return messages.map((message) => {
      // 解析class-validator的错误消息格式
      // 例如: "username must be longer than or equal to 3 characters"
      const match = message.match(/^(\w+)\s+(.+)$/);
      if (match) {
        return {
          field: match[1],
          message: match[2],
        };
      }
      return {
        field: 'unknown',
        message,
      };
    });
  }
}
```

#### 2.3 在main.ts中注册过滤器

**`src/main.ts`** (更新)
```typescript
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ValidationExceptionFilter } from './common/filters/validation-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 注册全局异常过滤器
  app.useGlobalFilters(
    new ValidationExceptionFilter(), // 先处理验证错误
    new HttpExceptionFilter(), // 处理其他错误
  );

  // ... 其他配置
}
```

### 阶段三：成功响应拦截器

#### 3.1 创建响应拦截器

**`src/common/interceptors/transform.interceptor.ts`** (新建)
```typescript
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SuccessResponse } from '../interfaces/error-response.interface';

/**
 * 响应转换拦截器
 * 统一成功响应的格式
 */
@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, SuccessResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<SuccessResponse<T>> {
    return next.handle().pipe(
      map((data) => ({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      })),
    );
  }
}
```

#### 3.2 在main.ts中注册拦截器

**`src/main.ts`** (更新)
```typescript
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 注册全局拦截器
  app.useGlobalInterceptors(new TransformInterceptor());

  // ... 其他配置
}
```

### 阶段四：错误日志增强

#### 4.1 创建错误日志服务

**`src/common/services/error-logger.service.ts`** (新建)
```typescript
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '../../services/config.service';

/**
 * 错误日志服务
 * 专门用于记录错误信息
 */
@Injectable()
export class ErrorLoggerService {
  private readonly logger = new Logger(ErrorLoggerService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * 记录错误
   */
  logError(
    error: Error,
    context?: string,
    metadata?: Record<string, any>,
  ): void {
    const errorInfo = {
      message: error.message,
      stack: error.stack,
      context,
      metadata,
      timestamp: new Date().toISOString(),
      environment: this.configService.app.nodeEnv,
    };

    // 开发环境输出详细堆栈
    if (this.configService.isDevelopment()) {
      this.logger.error(JSON.stringify(errorInfo, null, 2));
    } else {
      // 生产环境只记录关键信息
      this.logger.error(error.message, {
        context,
        ...metadata,
      });
    }

    // 可以在这里集成外部日志服务
    // 如：Sentry, LogRocket, DataDog等
  }

  /**
   * 记录警告
   */
  logWarning(message: string, context?: string, metadata?: Record<string, any>): void {
    this.logger.warn(message, {
      context,
      ...metadata,
      timestamp: new Date().toISOString(),
    });
  }
}
```

### 阶段五：更新服务使用新异常

#### 5.1 更新AuthService

**`src/services/auth.service.ts`** (部分更新)
```typescript
import { UnauthorizedException as NestUnauthorizedException } from '@nestjs/common';
import { UnauthorizedException } from '../common/exceptions/business.exception';
import { ErrorCode } from '../common/enums/error-code.enum';

@Injectable()
export class AuthService {
  async login(username: string, password: string) {
    const user = await this.userSrv.verifyCredentials(username, password);

    if (!user) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    // ... 其他代码
  }
}
```

#### 5.2 更新UserService

**`src/services/user.service.ts`** (部分更新)
```typescript
import { NotFoundException, BadRequestException } from '../common/exceptions/business.exception';

@Injectable()
export class UserService {
  async addUser(userData: Partial<User>): Promise<User> {
    const existingUser = await this.userRepository.findOne({
      where: { username: userData.username },
    });

    if (existingUser) {
      throw new BadRequestException(
        `用户 ${userData.username} 已存在`,
        { username: userData.username },
      );
    }

    // ... 其他代码
  }

  async deleteUser(username: string): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { username },
    });

    if (!user) {
      throw new NotFoundException(`用户 ${username} 不存在`);
    }

    // ... 其他代码
  }
}
```

### 阶段六：错误监控集成（可选）

#### 6.1 集成Sentry

```bash
npm install @sentry/node @sentry/integrations
```

**`src/common/services/sentry.service.ts`** (新建)
```typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { ConfigService } from '../../services/config.service';

@Injectable()
export class SentryService implements OnModuleInit {
  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    if (this.configService.isProduction()) {
      Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: this.configService.app.nodeEnv,
        tracesSampleRate: 0.1,
      });
    }
  }

  captureException(exception: Error, context?: any) {
    if (this.configService.isProduction()) {
      Sentry.captureException(exception, {
        extra: context,
      });
    }
  }
}
```

## 📋 实施检查清单

### 错误定义
- [ ] 创建错误响应接口
- [ ] 定义错误码枚举
- [ ] 创建业务异常类

### 异常处理
- [ ] 创建全局异常过滤器
- [ ] 创建验证异常过滤器
- [ ] 注册全局过滤器

### 响应格式
- [ ] 创建响应拦截器
- [ ] 统一成功响应格式
- [ ] 统一错误响应格式

### 日志记录
- [ ] 创建错误日志服务
- [ ] 集成错误日志到过滤器
- [ ] 配置日志级别

### 服务更新
- [ ] 更新AuthService使用新异常
- [ ] 更新UserService使用新异常
- [ ] 更新其他服务使用新异常

### 测试
- [ ] 测试全局异常过滤器
- [ ] 测试验证异常过滤器
- [ ] 测试响应拦截器

## 🧪 测试验证

### 异常过滤器测试

**`src/common/filters/http-exception.filter.spec.ts`** (新建)
```typescript
import { HttpExceptionFilter } from './http-exception.filter';
import { ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Response, Request } from 'express';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockResponse: Partial<Response>;
  let mockRequest: Partial<Request>;
  let mockArgumentsHost: ArgumentsHost;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockRequest = {
      url: '/test',
      method: 'GET',
    };
    mockArgumentsHost = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    } as any;
  });

  it('should handle HttpException', () => {
    const exception = new HttpException('Test error', HttpStatus.BAD_REQUEST);

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          statusCode: 400,
          message: 'Test error',
        }),
      }),
    );
  });

  it('should handle unknown exception', () => {
    const exception = new Error('Unexpected error');

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(500);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          statusCode: 500,
          code: '1000',
        }),
      }),
    );
  });
});
```

## 📊 错误响应示例

### 成功响应
```json
{
  "success": true,
  "data": {
    "id": "1",
    "username": "testuser"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### 验证错误响应
```json
{
  "success": false,
  "error": {
    "code": "1001",
    "message": "请求参数验证失败",
    "details": [
      {
        "field": "username",
        "message": "must be longer than or equal to 3 characters"
      }
    ],
    "timestamp": "2024-01-01T00:00:00.000Z",
    "path": "/auth/register",
    "statusCode": 400
  }
}
```

### 业务错误响应
```json
{
  "success": false,
  "error": {
    "code": "2006",
    "message": "用户 testuser 已存在",
    "details": {
      "username": "testuser"
    },
    "timestamp": "2024-01-01T00:00:00.000Z",
    "path": "/auth/register",
    "statusCode": 400
  }
}
```

## ⚠️ 注意事项

1. **敏感信息**：生产环境不要暴露堆栈信息
2. **错误消息**：向用户返回友好的错误消息
3. **日志记录**：记录详细的错误信息用于排查
4. **错误分类**：正确分类错误类型
5. **性能影响**：错误处理不应影响性能

## 🔄 后续优化

1. 实现错误重试机制
2. 添加错误告警
3. 实现错误统计分析
4. 添加错误恢复机制
5. 集成更多监控服务

---

**下一步**：完成错误处理后，继续实施 [性能优化方案](./06-PERFORMANCE.md)

