import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

/**
 * TransformInterceptor 单元测试套件
 *
 * 测试响应转换拦截器的功能，包括：
 * - 响应格式转换
 * - 时间戳添加
 */
describe('TransformInterceptor', () => {
  let interceptor: TransformInterceptor<unknown>;
  let executionContext: ExecutionContext;
  let callHandler: CallHandler & { handle: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TransformInterceptor],
    }).compile();

    interceptor = module.get<TransformInterceptor<unknown>>(TransformInterceptor);

    executionContext = {
      switchToHttp: jest.fn(),
      getClass: jest.fn(),
      getHandler: jest.fn(),
      getArgs: jest.fn(),
      getArgByIndex: jest.fn(),
      switchToRpc: jest.fn(),
      switchToWs: jest.fn(),
      getType: jest.fn(),
    } as unknown as ExecutionContext;

    callHandler = {
      handle: jest.fn(),
    } as unknown as CallHandler & { handle: jest.Mock };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(interceptor).toBeDefined();
  });

  describe('intercept', () => {
    it('应该将响应转换为统一格式', (done) => {
      // Arrange
      const mockData = { id: '1', name: 'test' };
      callHandler.handle.mockReturnValue(of(mockData));

      // Act
      const result = interceptor.intercept(executionContext, callHandler);

      // Assert
      result.subscribe((response) => {
        expect(response).toEqual({
          success: true,
          data: mockData,
          timestamp: expect.any(String),
        });
        expect(response.timestamp).toMatch(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
        );
        done();
      });
    });

    it('应该为 null 数据添加统一格式', (done) => {
      // Arrange
      callHandler.handle.mockReturnValue(of(null));

      // Act
      const result = interceptor.intercept(executionContext, callHandler);

      // Assert
      result.subscribe((response) => {
        expect(response).toEqual({
          success: true,
          data: null,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('应该为数组数据添加统一格式', (done) => {
      // Arrange
      const mockArray = [{ id: '1' }, { id: '2' }];
      callHandler.handle.mockReturnValue(of(mockArray));

      // Act
      const result = interceptor.intercept(executionContext, callHandler);

      // Assert
      result.subscribe((response) => {
        expect(response).toEqual({
          success: true,
          data: mockArray,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('应该为字符串数据添加统一格式', (done) => {
      // Arrange
      const mockString = 'test response';
      callHandler.handle.mockReturnValue(of(mockString));

      // Act
      const result = interceptor.intercept(executionContext, callHandler);

      // Assert
      result.subscribe((response) => {
        expect(response).toEqual({
          success: true,
          data: mockString,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('应该为数字数据添加统一格式', (done) => {
      // Arrange
      const mockNumber = 42;
      callHandler.handle.mockReturnValue(of(mockNumber));

      // Act
      const result = interceptor.intercept(executionContext, callHandler);

      // Assert
      result.subscribe((response) => {
        expect(response).toEqual({
          success: true,
          data: mockNumber,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('应该为布尔数据添加统一格式', (done) => {
      // Arrange
      const mockBoolean = true;
      callHandler.handle.mockReturnValue(of(mockBoolean));

      // Act
      const result = interceptor.intercept(executionContext, callHandler);

      // Assert
      result.subscribe((response) => {
        expect(response).toEqual({
          success: true,
          data: mockBoolean,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('应该为复杂对象数据添加统一格式', (done) => {
      // Arrange
      const mockComplexData = {
        user: {
          id: '1',
          username: 'testuser',
          roles: ['admin', 'user'],
        },
        metadata: {
          page: 1,
          total: 100,
        },
      };
      callHandler.handle.mockReturnValue(of(mockComplexData));

      // Act
      const result = interceptor.intercept(executionContext, callHandler);

      // Assert
      result.subscribe((response) => {
        expect(response).toEqual({
          success: true,
          data: mockComplexData,
          timestamp: expect.any(String),
        });
        done();
      });
    });
  });
});

