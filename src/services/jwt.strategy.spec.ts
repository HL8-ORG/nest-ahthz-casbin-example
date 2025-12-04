import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';
import { AuthService } from './auth.service';
import { ConfigService } from './config.service';
import { JwtPayload, User } from '../interfaces';

/**
 * JwtStrategy 单元测试套件
 *
 * 测试 JWT 策略的所有功能，包括：
 * - JWT 负载验证
 * - 用户验证
 * - 错误处理
 */
describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let authService: jest.Mocked<AuthService>;
  let configService: jest.Mocked<ConfigService>;

  const mockJwtPayload: JwtPayload = {
    id: 'user-123',
    username: 'testuser',
    tenantId: 'tenant_default',
  };

  const mockUser: User = {
    id: 'user-123',
    username: 'testuser',
  };

  beforeEach(async () => {
    const mockAuthService = {
      validateJwt: jest.fn(),
    };

    const mockConfigService = {
      jwtSecret: 'test-secret',
      jwt: {
        secret: 'test-secret',
        expiresIn: '1h',
        issuer: 'nest-authz-example',
        audience: 'nest-authz-users',
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
    authService = module.get(AuthService);
    configService = module.get(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(strategy).toBeDefined();
  });

  describe('构造函数', () => {
    it('应该正确初始化 JWT 策略', () => {
      // Assert
      expect(strategy).toBeDefined();
      expect(configService.jwtSecret).toBe('test-secret');
    });

    it('应该使用配置服务中的 JWT 密钥', () => {
      // Assert
      expect(configService.jwtSecret).toBeDefined();
      expect(configService.jwtSecret).toBe('test-secret');
    });
  });

  describe('validate', () => {
    it('应该成功验证有效的 JWT 负载并返回用户', async () => {
      // Arrange
      authService.validateJwt.mockResolvedValue(mockUser);

      // Act
      const result = await strategy.validate(mockJwtPayload);

      // Assert
      expect(result).toEqual({
        ...mockUser,
        tenantId: mockJwtPayload.tenantId,
      });
      expect(authService.validateJwt).toHaveBeenCalledWith(mockJwtPayload);
      expect(authService.validateJwt).toHaveBeenCalledTimes(1);
    });

    it('当负载缺少 id 时应该抛出 UnauthorizedException', async () => {
      // Arrange
      const invalidPayload = { username: 'testuser' } as any;

      // Act & Assert
      await expect(strategy.validate(invalidPayload)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(strategy.validate(invalidPayload)).rejects.toThrow(
        'Invalid token payload',
      );
      expect(authService.validateJwt).not.toHaveBeenCalled();
    });

    it('当负载为 null 时应该抛出 UnauthorizedException', async () => {
      // Act & Assert
      await expect(strategy.validate(null as any)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(strategy.validate(null as any)).rejects.toThrow(
        'Invalid token payload',
      );
      expect(authService.validateJwt).not.toHaveBeenCalled();
    });

    it('当负载为 undefined 时应该抛出 UnauthorizedException', async () => {
      // Act & Assert
      await expect(strategy.validate(undefined as any)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(strategy.validate(undefined as any)).rejects.toThrow(
        'Invalid token payload',
      );
      expect(authService.validateJwt).not.toHaveBeenCalled();
    });

    it('当用户不存在时应该抛出 UnauthorizedException', async () => {
      // Arrange
      authService.validateJwt.mockResolvedValue(null);

      // Act & Assert
      await expect(strategy.validate(mockJwtPayload)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(strategy.validate(mockJwtPayload)).rejects.toThrow(
        'User not found with id: user-123',
      );
      expect(authService.validateJwt).toHaveBeenCalledWith(mockJwtPayload);
    });

    it('应该正确处理空的 id 字段', async () => {
      // Arrange
      const payloadWithEmptyId = { id: '', username: 'testuser' };

      // Act & Assert
      await expect(strategy.validate(payloadWithEmptyId as any)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(authService.validateJwt).not.toHaveBeenCalled();
    });
  });
});

