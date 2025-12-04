import { Test, TestingModule } from '@nestjs/testing';
import {
  HttpException,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ArgumentsHost } from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';
import { ErrorCode } from '../enums/error-code.enum';
import { FastifyRequest, FastifyReply } from 'fastify';

/**
 * HttpExceptionFilter 单元测试套件
 *
 * 测试HTTP异常过滤器的所有功能，包括：
 * - HttpException 处理
 * - 未预期异常处理
 * - 错误码映射
 */
describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockRequest: Partial<FastifyRequest>;
  let mockResponse: Partial<FastifyReply>;
  let mockArgumentsHost: ArgumentsHost;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [HttpExceptionFilter],
    }).compile();

    filter = module.get<HttpExceptionFilter>(HttpExceptionFilter);

    mockRequest = {
      method: 'GET',
      url: '/test',
    } as Partial<FastifyRequest> & { url: string };

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(), // Fastify 适配器提供兼容方法
    } as Partial<FastifyReply>;

    mockArgumentsHost = {
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: () => mockRequest,
        getResponse: () => mockResponse,
      }),
      getArgByIndex: jest.fn(),
      getArgs: jest.fn(),
      getType: jest.fn(),
      switchToRpc: jest.fn(),
      switchToWs: jest.fn(),
    } as unknown as ArgumentsHost;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(filter).toBeDefined();
  });

  describe('catch', () => {
    it('应该处理 BadRequestException', () => {
      // Arrange
      const exception = new BadRequestException('Bad request');

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.BAD_REQUEST,
            message: 'Bad request',
            statusCode: 400,
            path: '/test',
          }),
        }),
      );
    });

    it('应该处理 UnauthorizedException', () => {
      // Arrange
      const exception = new UnauthorizedException('Unauthorized');

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.TOKEN_MISSING,
            message: '未提供有效的认证令牌，请先登录获取访问令牌',
            statusCode: 401,
          }),
        }),
      );
    });

    it('应该处理自定义消息的 UnauthorizedException', () => {
      // Arrange
      const exception = new UnauthorizedException('Custom unauthorized message');

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(401);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.UNAUTHORIZED,
            message: 'Custom unauthorized message',
            statusCode: 401,
          }),
        }),
      );
    });

    it('应该处理 NotFoundException', () => {
      // Arrange
      const exception = new NotFoundException('Not found');

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.NOT_FOUND,
            statusCode: 404,
          }),
        }),
      );
    });

    it('应该处理 ForbiddenException', () => {
      // Arrange
      const exception = new ForbiddenException('Forbidden');

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.FORBIDDEN,
            statusCode: 403,
          }),
        }),
      );
    });

    it('应该处理带对象响应的 HttpException', () => {
      // Arrange
      const exception = new BadRequestException({
        errorCode: 'CUSTOM_ERROR',
        message: 'Custom error message',
        details: { field: 'username' },
      });

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'CUSTOM_ERROR',
            message: 'Custom error message',
            details: { field: 'username' },
          }),
        }),
      );
    });

    it('应该处理字符串响应的 HttpException', () => {
      // Arrange
      const exception = new HttpException('Simple error message', 400);

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.BAD_REQUEST,
            message: 'Simple error message',
          }),
        }),
      );
    });

    it('应该处理未预期的异常（开发环境）', () => {
      // Arrange
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      const error = new Error('Unexpected error');

      // Act
      filter.catch(error, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.INTERNAL_SERVER_ERROR,
            message: '服务器内部错误',
            details: 'Unexpected error',
            statusCode: 500,
          }),
        }),
      );

      // Restore
      process.env.NODE_ENV = originalEnv;
    });

    it('应该处理未预期的异常（生产环境）', () => {
      // Arrange
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      const error = new Error('Unexpected error');

      // Act
      filter.catch(error, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.INTERNAL_SERVER_ERROR,
            message: '服务器内部错误',
            details: undefined,
            statusCode: 500,
          }),
        }),
      );

      // Restore
      process.env.NODE_ENV = originalEnv;
    });

    it('应该为所有响应添加时间戳', () => {
      // Arrange
      const exception = new BadRequestException('Test');

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      const callArgs = (mockResponse.send as jest.Mock).mock.calls[0][0];
      expect(callArgs.error.timestamp).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
      );
    });

    it('应该为所有响应添加路径信息', () => {
      // Arrange
      const exception = new BadRequestException('Test');
      Object.defineProperty(mockRequest, 'url', {
        value: '/api/users/123',
        writable: true,
        configurable: true,
      });

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      const callArgs = (mockResponse.send as jest.Mock).mock.calls[0][0];
      expect(callArgs.error.path).toBe('/api/users/123');
    });

    it('应该处理未知状态码的 HttpException', () => {
      // Arrange
      const exception = new HttpException('Custom error', 418); // I'm a teapot

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(418);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.INTERNAL_SERVER_ERROR, // 默认错误码
            statusCode: 418,
          }),
        }),
      );
    });
  });
});

