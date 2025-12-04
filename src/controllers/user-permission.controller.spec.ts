import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UserPermissionController } from './user-permission.controller';
import { UserService } from '../services/user.service';
import { User } from '../interfaces';
import { AuthZGuard } from '../nest-authz';
import { AuthGuard } from '@nestjs/passport';

/**
 * UserPermissionController 单元测试套件
 *
 * 测试用户权限控制器的所有功能，包括：
 * - 查询用户权限
 * - root 用户特殊处理
 */
describe('UserPermissionController', () => {
  let controller: UserPermissionController;
  let userService: jest.Mocked<UserService>;

  const mockUser: User = {
    id: 'user-123',
    username: 'testuser',
  };

  const mockRootUser: User = {
    id: 'root-id',
    username: 'root',
  };

  beforeEach(async () => {
    const mockUserService = {
      findById: jest.fn(),
      userPermissions: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserPermissionController],
      providers: [
        {
          provide: UserService,
          useValue: mockUserService,
        },
      ],
    })
      .overrideGuard(AuthGuard())
      .useValue({ canActivate: () => true })
      .overrideGuard(AuthZGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UserPermissionController>(
      UserPermissionController,
    );
    userService = module.get(UserService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(controller).toBeDefined();
  });

  describe('findUserPermissions', () => {
    it('应该返回普通用户的所有权限', async () => {
      // Arrange
      const userId = 'user-123';
      const permissions = [['user', 'read'], ['user', 'write']];

      userService.findById.mockResolvedValue(mockUser);
      userService.userPermissions.mockResolvedValue(permissions);

      // Act
      const result = await controller.findUserPermissions(userId);

      // Assert
      expect(result).toEqual(permissions);
      expect(userService.findById).toHaveBeenCalledWith(userId);
      expect(userService.userPermissions).toHaveBeenCalledWith(
        mockUser.username,
      );
    });

    it('当用户是 root 时应该返回通配符权限', async () => {
      // Arrange
      const userId = 'root-id';

      userService.findById.mockResolvedValue(mockRootUser);

      // Act
      const result = await controller.findUserPermissions(userId);

      // Assert
      expect(result).toEqual(['*']);
      expect(userService.findById).toHaveBeenCalledWith(userId);
      expect(userService.userPermissions).not.toHaveBeenCalled();
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const userId = 'nonexistent';

      userService.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(controller.findUserPermissions(userId)).rejects.toThrow(
        NotFoundException,
      );
      await expect(controller.findUserPermissions(userId)).rejects.toThrow(
        'The user not found',
      );
      expect(userService.userPermissions).not.toHaveBeenCalled();
    });
  });
});

