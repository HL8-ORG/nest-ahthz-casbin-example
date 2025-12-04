import { Test, TestingModule } from '@nestjs/testing';
import { RequestLoggerMiddleware } from './request-logger.middleware';
import { IncomingMessage, ServerResponse } from 'http';

/**
 * RequestLoggerMiddleware 单元测试套件
 *
 * 测试请求日志中间件的所有功能，包括：
 * - 请求路径过滤
 * - Authorization header 记录
 * - Token 预览记录
 */
describe('RequestLoggerMiddleware', () => {
  let middleware: RequestLoggerMiddleware;
  let mockRequest: Partial<IncomingMessage>;
  let mockResponse: Partial<ServerResponse>;
  let mockNext: () => void;
  let loggerSpy: jest.SpyInstance;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RequestLoggerMiddleware],
    }).compile();

    middleware = module.get<RequestLoggerMiddleware>(RequestLoggerMiddleware);

    mockRequest = {
      method: 'GET',
      url: '/users',
      headers: {},
    } as Partial<IncomingMessage>;

    mockResponse = {
      statusCode: 200,
    } as Partial<ServerResponse>;

    mockNext = jest.fn();

    // Spy on logger
    loggerSpy = jest.spyOn(middleware['logger'], 'debug');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(middleware).toBeDefined();
  });

  describe('use', () => {
    it('应该记录 /users 路径的请求', () => {
      // Arrange
      const request = { ...mockRequest, url: '/users' };

      // Act
      middleware.use(
        request as IncomingMessage,
        mockResponse as ServerResponse,
        mockNext,
      );

      // Assert
      expect(loggerSpy).toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });

    it('应该记录 /roles 路径的请求', () => {
      // Arrange
      const request = { ...mockRequest, url: '/roles' };

      // Act
      middleware.use(
        request as IncomingMessage,
        mockResponse as ServerResponse,
        mockNext,
      );

      // Assert
      expect(loggerSpy).toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });

    it('应该记录带 Authorization header 的请求', () => {
      // Arrange
      const request = {
        ...mockRequest,
        url: '/users',
        headers: {
          authorization: 'Bearer token1234567890',
        },
      } as Partial<IncomingMessage>;

      // Act
      middleware.use(
        request as IncomingMessage,
        mockResponse as ServerResponse,
        mockNext,
      );

      // Assert
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Authorization: Present'),
      );
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Token preview:'),
      );
      expect(mockNext).toHaveBeenCalled();
    });

    it('应该记录不带 Authorization header 的请求', () => {
      // Arrange
      const request = {
        ...mockRequest,
        url: '/users',
        headers: {},
      } as Partial<IncomingMessage>;

      // Act
      middleware.use(
        request as IncomingMessage,
        mockResponse as ServerResponse,
        mockNext,
      );

      // Assert
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('Authorization: Missing'),
      );
      expect(mockNext).toHaveBeenCalled();
    });

    it('不应该记录其他路径的请求', () => {
      // Arrange
      const request = { ...mockRequest, url: '/auth/login' };

      // Act
      middleware.use(
        request as IncomingMessage,
        mockResponse as ServerResponse,
        mockNext,
      );

      // Assert
      expect(loggerSpy).not.toHaveBeenCalled();
      expect(mockNext).toHaveBeenCalled();
    });

    it('应该只记录 token 的前30个字符', () => {
      // Arrange
      const longToken = 'Bearer ' + 'a'.repeat(100);
      const request = {
        ...mockRequest,
        url: '/users',
        headers: {
          authorization: longToken,
        },
      } as Partial<IncomingMessage>;

      // Act
      middleware.use(
        request as IncomingMessage,
        mockResponse as ServerResponse,
        mockNext,
      );

      // Assert
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringMatching(/Token preview: Bearer a+\.\.\./),
      );
      expect(mockNext).toHaveBeenCalled();
    });

    it('应该记录请求方法和路径', () => {
      // Arrange
      const request = {
        ...mockRequest,
        method: 'POST',
        url: '/users/123/roles',
      } as Partial<IncomingMessage>;

      // Act
      middleware.use(
        request as IncomingMessage,
        mockResponse as ServerResponse,
        mockNext,
      );

      // Assert
      expect(loggerSpy).toHaveBeenCalledWith(
        expect.stringContaining('POST /users/123/roles'),
      );
      expect(mockNext).toHaveBeenCalled();
    });

    it('应该调用 next() 函数', () => {
      // Arrange
      const request = { ...mockRequest, url: '/users' };

      // Act
      middleware.use(
        request as IncomingMessage,
        mockResponse as ServerResponse,
        mockNext,
      );

      // Assert
      expect(mockNext).toHaveBeenCalledTimes(1);
    });
  });
});

