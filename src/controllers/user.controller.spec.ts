import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { UserController } from './user.controller';
import { UserService } from '../services/user.service';
import { AuthZRBACService, AuthZGuard } from '../nest-authz';
import { AuthGuard } from '@nestjs/passport';
import { FastifyRequest } from 'fastify';

/**
 * UserController 单元测试套件
 *
 * 测试用户控制器的所有功能，包括：
 * - 查询所有用户
 * - 获取当前用户信息
 * - 权限控制示例
 */
describe('UserController', () => {
  let controller: UserController;
  let userService: jest.Mocked<UserService>;
  let rbacService: jest.Mocked<AuthZRBACService>;

  const mockUsers = [
    { id: '1', username: 'user1' },
    { id: '2', username: 'user2' },
  ];

  const mockRequest = {
    user: {
      id: 'user-123',
      username: 'testuser',
    },
  } as unknown as FastifyRequest & { user: { id: string; username: string } };

  beforeEach(async () => {
    const mockUserService = {
      findAll: jest.fn(),
    };

    const mockRbacService = {
      hasPermissionForUser: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        {
          provide: UserService,
          useValue: mockUserService,
        },
        {
          provide: AuthZRBACService,
          useValue: mockRbacService,
        },
      ],
    })
      .overrideGuard(AuthGuard())
      .useValue({ canActivate: () => true })
      .overrideGuard(AuthZGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UserController>(UserController);
    userService = module.get(UserService);
    rbacService = module.get(AuthZRBACService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(controller).toBeDefined();
  });

  describe('findUsers', () => {
    it('应该返回所有用户列表', async () => {
      // Arrange
      userService.findAll.mockResolvedValue(mockUsers);

      // Act
      const result = await controller.findUsers();

      // Assert
      expect(result).toEqual(mockUsers);
      expect(userService.findAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('printCurrentUser', () => {
    it('应该返回当前登录用户信息', async () => {
      // Act
      const result = await controller.printCurrentUser(mockRequest);

      // Assert
      expect(result).toEqual(mockRequest.user);
    });

    it('应该从请求对象中提取用户信息', async () => {
      // Arrange
      const customRequest = {
        user: {
          id: 'custom-id',
          username: 'customuser',
        },
      } as unknown as FastifyRequest & { user: { id: string; username: string } };

      // Act
      const result = await controller.printCurrentUser(customRequest);

      // Assert
      expect(result).toEqual(customRequest.user);
    });
  });

  describe('findAllUsers', () => {
    it('当用户有权限时应该返回所有用户', async () => {
      // Arrange
      const request = {
        user: { username: 'root' },
      } as unknown as FastifyRequest & { user: { username: string } };

      rbacService.hasPermissionForUser.mockResolvedValue(true);
      userService.findAll.mockResolvedValue(mockUsers);

      // Act
      const result = await controller.findAllUsers(request);

      // Assert
      expect(result).toEqual(mockUsers);
      expect(rbacService.hasPermissionForUser).toHaveBeenCalledWith(
        'root',
        'user',
        'read:any',
      );
      expect(userService.findAll).toHaveBeenCalled();
    });

    it('当用户没有权限时应该抛出 UnauthorizedException', async () => {
      // Arrange
      const request = {
        user: { username: 'regularuser' },
      } as unknown as FastifyRequest;

      rbacService.hasPermissionForUser.mockResolvedValue(false);

      // Act & Assert
      await expect(controller.findAllUsers(request)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(controller.findAllUsers(request)).rejects.toThrow(
        'You are not authorized to read users list',
      );
      expect(userService.findAll).not.toHaveBeenCalled();
    });

    it('应该从请求中提取用户名进行权限检查', async () => {
      // Arrange
      const request = {
        user: { username: 'testuser' },
      } as unknown as FastifyRequest;

      rbacService.hasPermissionForUser.mockResolvedValue(true);
      userService.findAll.mockResolvedValue(mockUsers);

      // Act
      await controller.findAllUsers(request);

      // Assert
      expect(rbacService.hasPermissionForUser).toHaveBeenCalledWith(
        'testuser',
        'user',
        'read:any',
      );
    });
  });
});

