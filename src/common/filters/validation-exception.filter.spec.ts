import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ArgumentsHost } from '@nestjs/common';
import { ValidationExceptionFilter } from './validation-exception.filter';
import { ErrorCode } from '../enums/error-code.enum';
import { FastifyRequest, FastifyReply } from 'fastify';

/**
 * ValidationExceptionFilter 单元测试套件
 *
 * 测试验证异常过滤器的所有功能，包括：
 * - 验证错误格式化
 * - 非验证错误的处理
 */
describe('ValidationExceptionFilter', () => {
  let filter: ValidationExceptionFilter;
  let mockRequest: Partial<FastifyRequest>;
  let mockResponse: Partial<FastifyReply>;
  let mockArgumentsHost: ArgumentsHost;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ValidationExceptionFilter],
    }).compile();

    filter = module.get<ValidationExceptionFilter>(ValidationExceptionFilter);

    mockRequest = {
      method: 'POST',
      url: '/auth/register',
    } as Partial<FastifyRequest>;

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
    it('应该处理验证错误数组', () => {
      // Arrange
      const exception = new BadRequestException([
        'username must be longer than or equal to 3 characters',
        'password must be longer than or equal to 8 characters',
      ]);

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.VALIDATION_ERROR,
            message: '请求参数验证失败',
            statusCode: 400,
            details: [
              {
                field: 'username',
                message: 'must be longer than or equal to 3 characters',
              },
              {
                field: 'password',
                message: 'must be longer than or equal to 8 characters',
              },
            ],
          }),
        }),
      );
    });

    it('应该格式化无法解析的验证错误', () => {
      // Arrange
      const exception = new BadRequestException([
        'This is a complex error message without field name pattern',
      ]);

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      const callArgs = (mockResponse.send as jest.Mock).mock.calls[0][0];
      // 如果正则匹配失败，会使用 'unknown' 作为字段名
      // 但如果正则匹配成功（比如匹配到 "This"），则使用匹配到的字段名
      expect(callArgs.error.details).toHaveLength(1);
      expect(callArgs.error.details[0]).toHaveProperty('field');
      expect(callArgs.error.details[0]).toHaveProperty('message');
    });

    it('应该处理非验证错误的 BadRequestException', () => {
      // Arrange
      const exception = new BadRequestException('Simple bad request');

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.BAD_REQUEST,
            message: 'Simple bad request',
            statusCode: 400,
          }),
        }),
      );
    });

    it('应该处理带对象响应的非验证错误', () => {
      // Arrange
      const exception = new BadRequestException({
        message: 'Custom error message',
      });

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCode.BAD_REQUEST,
            message: 'Custom error message',
          }),
        }),
      );
    });

    it('应该为所有响应添加时间戳', () => {
      // Arrange
      const exception = new BadRequestException(['username is required']);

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
      const exception = new BadRequestException(['test error']);
      Object.defineProperty(mockRequest, 'url', {
        value: '/api/users',
        writable: true,
        configurable: true,
      });

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      const callArgs = (mockResponse.send as jest.Mock).mock.calls[0][0];
      expect(callArgs.error.path).toBe('/api/users');
    });

    it('应该处理复杂的验证错误消息格式', () => {
      // Arrange
      const exception = new BadRequestException([
        'email must be an email',
        'age must be a number',
        'name should not be empty',
      ]);

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      const callArgs = (mockResponse.send as jest.Mock).mock.calls[0][0];
      expect(callArgs.error.details).toHaveLength(3);
      expect(callArgs.error.details[0]).toEqual({
        field: 'email',
        message: 'must be an email',
      });
      expect(callArgs.error.details[1]).toEqual({
        field: 'age',
        message: 'must be a number',
      });
    });

    it('应该处理无法匹配正则的验证错误消息', () => {
      // Arrange
      // 使用一个以非单词字符开头的消息，确保无法匹配正则
      const exception = new BadRequestException([
        '!@#$% Invalid format without field name',
      ]);

      // Act
      filter.catch(exception, mockArgumentsHost);

      // Assert
      const callArgs = (mockResponse.send as jest.Mock).mock.calls[0][0];
      expect(callArgs.error.details).toEqual([
        {
          field: 'unknown',
          message: '!@#$% Invalid format without field name',
        },
      ]);
    });
  });
});

