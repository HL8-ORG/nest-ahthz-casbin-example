import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { UserRoleController } from './user-role.controller';
import { UserService } from '../services/user.service';
import { RoleService } from '../services/role.service';
import { AssignUserRoleInput } from '../dto/assign-user-role.input';
import { User, Role } from '../interfaces';
import { AuthZGuard } from '../nest-authz';
import { AuthGuard } from '@nestjs/passport';

/**
 * UserRoleController 单元测试套件
 *
 * 测试用户角色控制器的所有功能，包括：
 * - 查询用户角色
 * - 分配用户角色
 * - 撤销用户角色
 */
describe('UserRoleController', () => {
  let controller: UserRoleController;
  let userService: jest.Mocked<UserService>;
  let roleService: jest.Mocked<RoleService>;

  const mockUser: User = {
    id: 'user-123',
    username: 'testuser',
  };

  const mockRole: Role = {
    id: 'role-123',
    name: 'admin',
    description: 'Admin role',
  };

  beforeEach(async () => {
    const mockUserService = {
      findById: jest.fn(),
      assignedRoles: jest.fn(),
    };

    const mockRoleService = {
      findById: jest.fn(),
      assignUser: jest.fn(),
      deAssignUser: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserRoleController],
      providers: [
        {
          provide: UserService,
          useValue: mockUserService,
        },
        {
          provide: RoleService,
          useValue: mockRoleService,
        },
      ],
    })
      .overrideGuard(AuthGuard())
      .useValue({ canActivate: () => true })
      .overrideGuard(AuthZGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UserRoleController>(UserRoleController);
    userService = module.get(UserService);
    roleService = module.get(RoleService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(controller).toBeDefined();
  });

  describe('findUserRoles', () => {
    it('应该返回用户的所有角色', async () => {
      // Arrange
      const userId = 'user-123';
      const roles = ['admin', 'user'];

      userService.findById.mockResolvedValue(mockUser);
      userService.assignedRoles.mockResolvedValue(roles);

      // Act
      const result = await controller.findUserRoles(userId);

      // Assert
      expect(result).toEqual(roles);
      expect(userService.findById).toHaveBeenCalledWith(userId);
      expect(userService.assignedRoles).toHaveBeenCalledWith(mockUser.username);
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const userId = 'nonexistent';

      userService.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(controller.findUserRoles(userId)).rejects.toThrow(
        NotFoundException,
      );
      await expect(controller.findUserRoles(userId)).rejects.toThrow(
        'The user not found',
      );
      expect(userService.assignedRoles).not.toHaveBeenCalled();
    });
  });

  describe('assignUserRole', () => {
    it('应该成功为用户分配角色', async () => {
      // Arrange
      const userId = 'user-123';
      const assignInput: AssignUserRoleInput = {
        roleName: 'admin',
      };

      userService.findById.mockResolvedValue(mockUser);
      roleService.assignUser.mockResolvedValue(true);

      // Act
      const result = await controller.assignUserRole(userId, assignInput);

      // Assert
      expect(result).toBe(true);
      expect(userService.findById).toHaveBeenCalledWith(userId);
      expect(roleService.assignUser).toHaveBeenCalledWith(
        mockUser.username,
        assignInput.roleName,
      );
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const userId = 'nonexistent';
      const assignInput: AssignUserRoleInput = {
        roleName: 'admin',
      };

      userService.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(
        controller.assignUserRole(userId, assignInput),
      ).rejects.toThrow(NotFoundException);
      await expect(
        controller.assignUserRole(userId, assignInput),
      ).rejects.toThrow('The user not found');
      expect(roleService.assignUser).not.toHaveBeenCalled();
    });

    it('当尝试修改 root 用户角色时应该抛出 BadRequestException', async () => {
      // Arrange
      const userId = 'root-id';
      const rootUser: User = {
        id: userId,
        username: 'root',
      };
      const assignInput: AssignUserRoleInput = {
        roleName: 'admin',
      };

      userService.findById.mockResolvedValue(rootUser);

      // Act & Assert
      await expect(
        controller.assignUserRole(userId, assignInput),
      ).rejects.toThrow(BadRequestException);
      await expect(
        controller.assignUserRole(userId, assignInput),
      ).rejects.toThrow('Built in root user role can not be changed');
      expect(roleService.assignUser).not.toHaveBeenCalled();
    });
  });

  describe('deAssignUserRole', () => {
    it('应该成功撤销用户的角色', async () => {
      // Arrange
      const userId = 'user-123';
      const roleId = 'role-123';

      userService.findById.mockResolvedValue(mockUser);
      roleService.findById.mockResolvedValue(mockRole);
      roleService.deAssignUser.mockResolvedValue(true);

      // Act
      const result = await controller.deAssignUserRole(userId, roleId);

      // Assert
      expect(result).toBe(true);
      expect(userService.findById).toHaveBeenCalledWith(userId);
      expect(roleService.findById).toHaveBeenCalledWith(roleId);
      expect(roleService.deAssignUser).toHaveBeenCalledWith(
        mockUser.username,
        mockRole.name,
      );
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const userId = 'nonexistent';
      const roleId = 'role-123';

      userService.findById.mockResolvedValue(null);
      roleService.findById.mockResolvedValue(mockRole);

      // Act & Assert
      await expect(
        controller.deAssignUserRole(userId, roleId),
      ).rejects.toThrow(NotFoundException);
      await expect(
        controller.deAssignUserRole(userId, roleId),
      ).rejects.toThrow('The user not found');
      expect(roleService.deAssignUser).not.toHaveBeenCalled();
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const userId = 'user-123';
      const roleId = 'nonexistent';

      userService.findById.mockResolvedValue(mockUser);
      roleService.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(
        controller.deAssignUserRole(userId, roleId),
      ).rejects.toThrow(NotFoundException);
      await expect(
        controller.deAssignUserRole(userId, roleId),
      ).rejects.toThrow('The role not found');
      expect(roleService.deAssignUser).not.toHaveBeenCalled();
    });
  });

  describe('deAssignUserRoles', () => {
    it('应该抛出 BadRequestException 表示方法未实现', async () => {
      // Arrange
      const userId = 'user-123';
      const where = { roleName: 'admin' };

      // Act & Assert
      await expect(
        controller.deAssignUserRoles(),
      ).rejects.toThrow(BadRequestException);
      await expect(
        controller.deAssignUserRoles(),
      ).rejects.toThrow('The method not implemented');
    });
  });
});

