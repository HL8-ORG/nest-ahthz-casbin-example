import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from '../services/auth.service';
import { LoginInput } from '../dto/login.input';
import { RegisterInput } from '../dto/register.input';
import { User } from '../interfaces';

/**
 * AuthController 单元测试套件
 *
 * 测试认证控制器的所有功能，包括：
 * - 用户登录
 * - 用户注册
 */
describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;

  const mockLoginResult = {
    userId: 'user-123',
    accessToken: 'mock-jwt-token',
  };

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

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(controller).toBeDefined();
  });

  describe('login', () => {
    it('应该成功处理登录请求', async () => {
      // Arrange
      const loginInput: LoginInput = {
        username: 'testuser',
        password: 'password123',
      };

      authService.login.mockResolvedValue(mockLoginResult);

      // Act
      const result = await controller.login(loginInput);

      // Assert
      expect(result).toEqual(mockLoginResult);
      expect(authService.login).toHaveBeenCalledWith(
        loginInput.username,
        loginInput.password,
      );
      expect(authService.login).toHaveBeenCalledTimes(1);
    });

    it('应该传递正确的用户名和密码给服务', async () => {
      // Arrange
      const loginInput: LoginInput = {
        username: 'alice',
        password: 'securepass',
      };

      authService.login.mockResolvedValue(mockLoginResult);

      // Act
      await controller.login(loginInput);

      // Assert
      expect(authService.login).toHaveBeenCalledWith('alice', 'securepass');
    });
  });

  describe('register', () => {
    it('应该成功处理注册请求', async () => {
      // Arrange
      const registerInput: RegisterInput = {
        username: 'newuser',
        password: 'Password123!',
      };

      authService.register.mockResolvedValue(undefined);

      // Act
      await controller.register(registerInput);

      // Assert
      expect(authService.register).toHaveBeenCalled();
      const callArgs = authService.register.mock.calls[0][0] as User;
      expect(callArgs.username).toBe(registerInput.username);
      expect(callArgs.password).toBe(registerInput.password);
      expect(callArgs.id).toBeDefined();
    });

    it('应该为注册用户生成 UUID', async () => {
      // Arrange
      const registerInput: RegisterInput = {
        username: 'newuser',
        password: 'Password123!',
      };

      authService.register.mockResolvedValue(undefined);

      // Act
      await controller.register(registerInput);

      // Assert
      const callArgs = authService.register.mock.calls[0][0] as User;
      expect(callArgs.id).toBeDefined();
      expect(typeof callArgs.id).toBe('string');
      expect(callArgs.id.length).toBeGreaterThan(0);
    });

    it('应该传递完整的用户数据给服务', async () => {
      // Arrange
      const registerInput: RegisterInput = {
        username: 'bob',
        password: 'SecurePass456!',
      };

      authService.register.mockResolvedValue(undefined);

      // Act
      await controller.register(registerInput);

      // Assert
      expect(authService.register).toHaveBeenCalledTimes(1);
      const callArgs = authService.register.mock.calls[0][0] as User;
      expect(callArgs.username).toBe('bob');
      expect(callArgs.password).toBe('SecurePass456!');
    });
  });
});

