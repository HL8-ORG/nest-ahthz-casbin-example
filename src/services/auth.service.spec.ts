import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UserService } from './user.service';
import { JwtPayload, User } from '../interfaces';

/**
 * AuthService 单元测试套件
 *
 * 测试认证服务的所有功能，包括：
 * - JWT 验证
 * - 用户登录
 * - 用户注册
 */
describe('AuthService', () => {
  let service: AuthService;
  let userService: jest.Mocked<UserService>;
  let jwtService: jest.Mocked<JwtService>;

  const mockUser: User = {
    id: 'user-123',
    username: 'testuser',
  };

  const mockJwtPayload: JwtPayload = {
    id: 'user-123',
    username: 'testuser',
    tenantId: 'tenant_default',
  };

  beforeEach(async () => {
    // 创建 UserService 和 JwtService 的 mock 对象
    const mockUserService = {
      findById: jest.fn(),
      findEntityById: jest.fn(),
      verifyCredentials: jest.fn(),
      addUser: jest.fn(),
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(service).toBeDefined();
  });

  describe('validateJwt', () => {
    it('应该根据 JWT 负载返回用户信息', async () => {
      // Arrange
      userService.findById.mockResolvedValue(mockUser);

      // Act
      const result = await service.validateJwt(mockJwtPayload);

      // Assert
      expect(result).toEqual(mockUser);
      expect(userService.findById).toHaveBeenCalledWith(
        mockJwtPayload.id,
        mockJwtPayload.tenantId,
      );
      expect(userService.findById).toHaveBeenCalledTimes(1);
    });

    it('当用户不存在时应该返回 null', async () => {
      // Arrange
      userService.findById.mockResolvedValue(null);

      // Act
      const result = await service.validateJwt(mockJwtPayload);

      // Assert
      expect(result).toBeNull();
      expect(userService.findById).toHaveBeenCalledWith(
        mockJwtPayload.id,
        mockJwtPayload.tenantId,
      );
    });
  });

  describe('login', () => {
    it('应该成功登录并返回访问令牌', async () => {
      // Arrange
      const username = 'testuser';
      const password = 'password123';
      const mockToken = 'mock-jwt-token';
      const mockUserEntity = {
        id: mockUser.id,
        username: mockUser.username,
        tenantId: 'tenant_default',
      };

      userService.verifyCredentials.mockResolvedValue(mockUser);
      userService.findEntityById.mockResolvedValue(mockUserEntity as any);
      jwtService.sign.mockReturnValue(mockToken);

      // Act
      const result = await service.login(username, password);

      // Assert
      expect(result).toEqual({
        userId: mockUser.id,
        accessToken: mockToken,
      });
      expect(userService.verifyCredentials).toHaveBeenCalledWith(
        username,
        password,
        'tenant_default',
      );
      expect(userService.findEntityById).toHaveBeenCalledWith(
        mockUser.id,
        'tenant_default',
      );
      expect(jwtService.sign).toHaveBeenCalledWith({
        id: mockUser.id,
        username: mockUser.username,
        tenantId: 'tenant_default',
      });
    });

    it('当凭证错误时应该抛出 UnauthorizedException', async () => {
      // Arrange
      const username = 'testuser';
      const password = 'wrongpassword';

      userService.verifyCredentials.mockResolvedValue(null);

      // Act & Assert
      await expect(service.login(username, password)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.login(username, password)).rejects.toThrow(
        'username or password incorrect!',
      );
      expect(userService.verifyCredentials).toHaveBeenCalledWith(
        username,
        password,
        'tenant_default',
      );
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('应该使用正确的负载结构生成 JWT', async () => {
      // Arrange
      const username = 'testuser';
      const password = 'password123';
      const mockToken = 'mock-jwt-token';
      const mockUserEntity = {
        id: mockUser.id,
        username: mockUser.username,
        tenantId: 'tenant_default',
      };

      userService.verifyCredentials.mockResolvedValue(mockUser);
      userService.findEntityById.mockResolvedValue(mockUserEntity as any);
      jwtService.sign.mockReturnValue(mockToken);

      // Act
      await service.login(username, password);

      // Assert
      expect(userService.verifyCredentials).toHaveBeenCalledWith(
        username,
        password,
        'tenant_default',
      );
      expect(userService.findEntityById).toHaveBeenCalledWith(
        mockUser.id,
        'tenant_default',
      );
      expect(jwtService.sign).toHaveBeenCalledWith({
        id: mockUser.id,
        username: mockUser.username,
        tenantId: 'tenant_default',
      });
    });
  });

  describe('register', () => {
    it('应该成功注册新用户', async () => {
      // Arrange
      const newUser: User = {
        id: 'new-user-123',
        username: 'newuser',
        password: 'password123',
      };

      userService.addUser.mockResolvedValue(undefined);

      // Act
      await service.register(newUser);

      // Assert
      expect(userService.addUser).toHaveBeenCalledWith(newUser);
      expect(userService.addUser).toHaveBeenCalledTimes(1);
    });

    it('应该传递完整的用户数据给 UserService', async () => {
      // Arrange
      const newUser: User = {
        id: 'new-user-456',
        username: 'anotheruser',
        password: 'securepassword',
      };

      userService.addUser.mockResolvedValue(undefined);

      // Act
      await service.register(newUser);

      // Assert
      expect(userService.addUser).toHaveBeenCalledWith(newUser);
    });
  });
});

