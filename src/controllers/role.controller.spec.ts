import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { RoleController } from './role.controller';
import { RoleService } from '../services/role.service';
import { CreateRoleInput } from '../dto/create-role.input';
import { AddRolePermissionInput } from '../dto/add-role-permission.input';
import { Role } from '../interfaces';
import { Role as RoleEntity } from '../entities/role.entity';
import { AuthAction, AuthZGuard } from '../nest-authz';
import { Resource } from '../resources';
import { AuthGuard } from '@nestjs/passport';

/**
 * RoleController 单元测试套件
 *
 * 测试角色控制器的所有功能，包括：
 * - 查询所有角色
 * - 创建角色
 * - 查询角色权限
 * - 为角色添加权限
 */
describe('RoleController', () => {
  let controller: RoleController;
  let roleService: jest.Mocked<RoleService>;

  const mockRoles: Role[] = [
    { id: '1', name: 'admin', description: 'Admin role' },
    { id: '2', name: 'user', description: 'User role' },
  ];

  const mockRole: Role = {
    id: 'role-123',
    name: 'admin',
    description: 'Administrator role',
  };

  const mockRoleEntity: RoleEntity = {
    id: 'role-123',
    name: 'admin',
    description: 'Administrator role',
    tenantId: 'tenant_default',
    isActive: true,
    users: {} as any,
    permissions: {} as any,
    createdAt: new Date(),
    updatedAt: new Date(),
  };


  beforeEach(async () => {
    const mockRoleService = {
      findAllRoles: jest.fn(),
      addRole: jest.fn(),
      findById: jest.fn(),
      findPermissionsForRole: jest.fn(),
      grantPermission: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [RoleController],
      providers: [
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

    controller = module.get<RoleController>(RoleController);
    roleService = module.get(RoleService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(controller).toBeDefined();
  });

  describe('findAllRoles', () => {
    it('应该返回所有角色列表', async () => {
      // Arrange
      roleService.findAllRoles.mockResolvedValue(mockRoles);

      // Act
      const result = await controller.findAllRoles();

      // Assert
      expect(result).toEqual(mockRoles);
      expect(roleService.findAllRoles).toHaveBeenCalledTimes(1);
    });
  });

  describe('createRole', () => {
    it('应该成功创建新角色', async () => {
      // Arrange
      const createRoleInput: CreateRoleInput = {
        name: 'newrole',
        description: 'New role description',
      };

      roleService.addRole.mockResolvedValue(mockRoleEntity);

      // Act
      const result = await controller.createRole(createRoleInput);

      // Assert
      expect(roleService.addRole).toHaveBeenCalled();
      const callArgs = roleService.addRole.mock.calls[0][0] as Role;
      expect(callArgs.name).toBe(createRoleInput.name);
      expect(callArgs.description).toBe(createRoleInput.description);
      expect(callArgs.id).toBeDefined();
      expect(result).toEqual(mockRoleEntity);
    });

    it('应该为角色生成 UUID', async () => {
      // Arrange
      const createRoleInput: CreateRoleInput = {
        name: 'newrole',
        description: 'New role',
      };

      roleService.addRole.mockResolvedValue(mockRoleEntity);

      // Act
      await controller.createRole(createRoleInput);

      // Assert
      const callArgs = roleService.addRole.mock.calls[0][0] as Role;
      expect(callArgs.id).toBeDefined();
      expect(typeof callArgs.id).toBe('string');
    });
  });

  describe('findRolePermissions', () => {
    it('应该返回角色的所有权限', async () => {
      // Arrange
      const roleId = 'role-123';
      const permissions = [['user', 'read'], ['user', 'write']];

      roleService.findById.mockResolvedValue(mockRole);
      roleService.findPermissionsForRole.mockResolvedValue(permissions);

      // Act
      const result = await controller.findRolePermissions(roleId);

      // Assert
      expect(result).toEqual(permissions);
      expect(roleService.findById).toHaveBeenCalledWith(roleId);
      expect(roleService.findPermissionsForRole).toHaveBeenCalledWith(
        mockRoleEntity.name,
      );
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const roleId = 'nonexistent';

      roleService.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(controller.findRolePermissions(roleId)).rejects.toThrow(
        NotFoundException,
      );
      await expect(controller.findRolePermissions(roleId)).rejects.toThrow(
        'The role not found',
      );
      expect(roleService.findPermissionsForRole).not.toHaveBeenCalled();
    });
  });

  describe('addRolePermission', () => {
    it('应该成功为角色添加权限', async () => {
      // Arrange
      const roleId = 'role-123';
      const addPermissionDto: AddRolePermissionInput = {
        operation: AuthAction.READ_ANY,
        resource: Resource.USERS_LIST,
      };

      roleService.findById.mockResolvedValue(mockRole);
      roleService.grantPermission.mockResolvedValue(true);

      // Act
      const result = await controller.addRolePermission(roleId, addPermissionDto);

      // Assert
      expect(result).toBe(true);
      expect(roleService.findById).toHaveBeenCalledWith(roleId);
      expect(roleService.grantPermission).toHaveBeenCalledWith(
        mockRoleEntity.name,
        addPermissionDto.operation,
        addPermissionDto.resource,
      );
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const roleId = 'nonexistent';
      const addPermissionDto: AddRolePermissionInput = {
        operation: AuthAction.READ_ANY,
        resource: Resource.USERS_LIST,
      };

      roleService.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(
        controller.addRolePermission(roleId, addPermissionDto),
      ).rejects.toThrow(NotFoundException);
      await expect(
        controller.addRolePermission(roleId, addPermissionDto),
      ).rejects.toThrow('The role not found');
      expect(roleService.grantPermission).not.toHaveBeenCalled();
    });
  });
});

