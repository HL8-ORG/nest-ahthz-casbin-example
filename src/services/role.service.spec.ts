import { Test, TestingModule } from '@nestjs/testing';
import { EntityManager } from '@mikro-orm/core';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import {
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { RoleService } from './role.service';
import { UserService } from './user.service';
import { AuthZRBACService, AuthAction } from '../nest-authz';
import { TenantContextService } from './tenant-context.service';
import { Role } from '../interfaces';
import { Role as RoleEntity } from '../entities/role.entity';
import { Permission as PermissionEntity } from '../entities/permission.entity';
import { ResourceGroup, Resource } from '../resources';

/**
 * RoleService 单元测试套件
 *
 * 测试角色服务的所有功能，包括：
 * - 角色创建和删除
 * - 用户角色分配和撤销
 * - 角色权限授予和撤销
 * - 角色查询
 */
describe('RoleService', () => {
  let service: RoleService;
  let roleRepository: any;
  let permissionRepository: any;
  let entityManager: jest.Mocked<EntityManager>;
  let userService: jest.Mocked<UserService>;
  let authzService: jest.Mocked<AuthZRBACService>;
  let tenantContextService: jest.Mocked<TenantContextService>;

  const mockRoleEntity: Partial<RoleEntity> = {
    id: 'role-123',
    name: 'admin',
    description: 'Administrator role',
    isActive: true,
  };

  const mockRole: Role = {
    id: 'role-123',
    name: 'admin',
    description: 'Administrator role',
  };

  beforeEach(async () => {
    // 创建 mock 对象
    const mockRoleRepository = {
      findOne: jest.fn(),
      findAll: jest.fn(),
      find: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    };

    const mockPermissionRepository = {
      findOne: jest.fn(),
      findAll: jest.fn(),
    };

    const mockEntityManager = {
      persistAndFlush: jest.fn(),
      removeAndFlush: jest.fn(),
    };

    const mockUserService = {
      exists: jest.fn(),
    };

    const mockAuthzService = {
      deleteRole: jest.fn(),
      addRoleForUser: jest.fn(),
      deleteRoleForUser: jest.fn(),
      hasRoleForUser: jest.fn(),
      addPermissionForUser: jest.fn(),
      deletePermissionForUser: jest.fn(),
      hasPermissionForUser: jest.fn(),
      getUsersForRole: jest.fn(),
      getPermissionsForUser: jest.fn(),
    };

    const mockTenantContextService = {
      getTenantId: jest.fn().mockReturnValue('tenant_default'),
      getTenantIdFromRequest: jest.fn().mockReturnValue('tenant_default'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RoleService,
        {
          provide: getRepositoryToken(RoleEntity),
          useValue: mockRoleRepository,
        },
        {
          provide: getRepositoryToken(PermissionEntity),
          useValue: mockPermissionRepository,
        },
        {
          provide: EntityManager,
          useValue: mockEntityManager,
        },
        {
          provide: UserService,
          useValue: mockUserService,
        },
        {
          provide: AuthZRBACService,
          useValue: mockAuthzService,
        },
        {
          provide: TenantContextService,
          useValue: mockTenantContextService,
        },
      ],
    }).compile();

    service = module.get<RoleService>(RoleService);
    roleRepository = module.get(getRepositoryToken(RoleEntity));
    permissionRepository = module.get(
      getRepositoryToken(require('../entities/permission.entity').Permission),
    );
    entityManager = module.get(EntityManager);
    userService = module.get(UserService);
    authzService = module.get(AuthZRBACService);
    tenantContextService = module.get(TenantContextService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(service).toBeDefined();
  });

  describe('addRole', () => {
    it('应该成功创建新角色', async () => {
      // Arrange
      roleRepository.findOne.mockResolvedValue(null);
      roleRepository.create.mockReturnValue(mockRoleEntity);
      entityManager.persistAndFlush.mockResolvedValue(undefined);

      // Act
      const result = await service.addRole(mockRole);

      // Assert
      expect(roleRepository.findOne).toHaveBeenCalledWith({
        name: mockRole.name,
        tenantId: 'tenant_default',
      });
      expect(roleRepository.create).toHaveBeenCalledWith({
        name: mockRole.name,
        description: mockRole.description,
        isActive: true,
        tenantId: 'tenant_default',
      });
      expect(entityManager.persistAndFlush).toHaveBeenCalled();
      expect(result).toEqual(mockRoleEntity);
    });

    it('当角色名已存在时应该抛出 BadRequestException', async () => {
      // Arrange
      roleRepository.findOne.mockResolvedValue({
        ...mockRoleEntity,
        tenantId: 'tenant_default',
      });

      // Act & Assert
      await expect(service.addRole(mockRole)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.addRole(mockRole)).rejects.toThrow(
        'The role admin already exists',
      );
      expect(roleRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('deleteRole', () => {
    it('应该成功删除角色', async () => {
      // Arrange
      const roleName = 'admin';

      roleRepository.findOne.mockResolvedValue({
        ...mockRoleEntity,
        tenantId: 'tenant_default',
      });
      entityManager.removeAndFlush.mockResolvedValue(undefined);
      authzService.deleteRole.mockResolvedValue(undefined);

      // Act
      await service.deleteRole(roleName);

      // Assert
      expect(roleRepository.findOne).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(entityManager.removeAndFlush).toHaveBeenCalledWith(
        expect.objectContaining({
          ...mockRoleEntity,
          tenantId: 'tenant_default',
        }),
      );
      expect(authzService.deleteRole).toHaveBeenCalledWith(roleName);
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const roleName = 'nonexistent';

      roleRepository.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.deleteRole(roleName)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.deleteRole(roleName)).rejects.toThrow(
        'The role nonexistent not found.',
      );
      expect(entityManager.removeAndFlush).not.toHaveBeenCalled();
      expect(authzService.deleteRole).not.toHaveBeenCalled();
    });
  });

  describe('assignUser', () => {
    it('应该成功分配用户到角色', async () => {
      // Arrange
      const username = 'testuser';
      const roleName = 'admin';

      userService.exists.mockResolvedValue(true);
      roleRepository.count.mockResolvedValue(1);
      authzService.addRoleForUser.mockResolvedValue(true);

      // Act
      const result = await service.assignUser(username, roleName);

      // Assert
      expect(userService.exists).toHaveBeenCalledWith(
        username,
        'tenant_default',
      );
      expect(roleRepository.count).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(authzService.addRoleForUser).toHaveBeenCalledWith(
        username,
        roleName,
        'tenant_default',
      );
      expect(result).toBe(true);
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const username = 'nonexistent';
      const roleName = 'admin';

      userService.exists.mockResolvedValue(false);

      // Act & Assert
      await expect(service.assignUser(username, roleName)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.assignUser(username, roleName)).rejects.toThrow(
        'The user nonexistent not found',
      );
      expect(authzService.addRoleForUser).not.toHaveBeenCalled();
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const username = 'testuser';
      const roleName = 'nonexistent';

      userService.exists.mockResolvedValue(true);
      roleRepository.count.mockResolvedValue(0);

      // Act & Assert
      await expect(service.assignUser(username, roleName)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.assignUser(username, roleName)).rejects.toThrow(
        'The role nonexistent not found',
      );
      expect(authzService.addRoleForUser).not.toHaveBeenCalled();
    });
  });

  describe('deAssignUser', () => {
    it('应该成功撤销用户的角色', async () => {
      // Arrange
      const username = 'testuser';
      const roleName = 'admin';

      userService.exists.mockResolvedValue(true);
      roleRepository.count.mockResolvedValue(1);
      authzService.hasRoleForUser.mockResolvedValue(true);
      authzService.deleteRoleForUser.mockResolvedValue(true);

      // Act
      const result = await service.deAssignUser(username, roleName);

      // Assert
      expect(userService.exists).toHaveBeenCalledWith(
        username,
        'tenant_default',
      );
      expect(roleRepository.count).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(authzService.hasRoleForUser).toHaveBeenCalledWith(
        username,
        roleName,
        'tenant_default',
      );
      expect(authzService.deleteRoleForUser).toHaveBeenCalledWith(
        username,
        roleName,
        'tenant_default',
      );
      expect(result).toBe(true);
    });

    it('当用户没有该角色时应该抛出 BadRequestException', async () => {
      // Arrange
      const username = 'testuser';
      const roleName = 'admin';

      userService.exists.mockResolvedValue(true);
      roleRepository.count.mockResolvedValue(1);
      authzService.hasRoleForUser.mockResolvedValue(false);

      // Act & Assert
      await expect(service.deAssignUser(username, roleName)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.deAssignUser(username, roleName)).rejects.toThrow(
        'The user testuser does not have role admin',
      );
      expect(authzService.deleteRoleForUser).not.toHaveBeenCalled();
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const username = 'nonexistent';
      const roleName = 'admin';

      userService.exists.mockResolvedValue(false);

      // Act & Assert
      await expect(service.deAssignUser(username, roleName)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.deAssignUser(username, roleName)).rejects.toThrow(
        'The user nonexistent not found',
      );
      expect(authzService.hasRoleForUser).not.toHaveBeenCalled();
      expect(authzService.deleteRoleForUser).not.toHaveBeenCalled();
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const username = 'testuser';
      const roleName = 'nonexistent';

      userService.exists.mockResolvedValue(true);
      roleRepository.count.mockResolvedValue(0);

      // Act & Assert
      await expect(service.deAssignUser(username, roleName)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.deAssignUser(username, roleName)).rejects.toThrow(
        'The role nonexistent not found',
      );
      expect(authzService.hasRoleForUser).not.toHaveBeenCalled();
      expect(authzService.deleteRoleForUser).not.toHaveBeenCalled();
    });
  });

  describe('grantPermission', () => {
    it('应该成功授予角色权限', async () => {
      // Arrange
      const roleName = 'admin';
      const operation: AuthAction = AuthAction.READ_ANY;
      const resource: Resource = Resource.USERS_LIST;

      roleRepository.count.mockResolvedValue(1);
      authzService.addPermissionForUser.mockResolvedValue(true);

      // Act
      const result = await service.grantPermission(roleName, operation, resource);

      // Assert
      expect(roleRepository.count).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(authzService.addPermissionForUser).toHaveBeenCalledWith(
        roleName,
        resource,
        operation,
      );
      expect(result).toBe(true);
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const roleName = 'nonexistent';
      const operation: AuthAction = AuthAction.READ_ANY;
      const resource: Resource = Resource.USERS_LIST;

      roleRepository.count.mockResolvedValue(0);

      // Act & Assert
      await expect(
        service.grantPermission(roleName, operation, resource),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.grantPermission(roleName, operation, resource),
      ).rejects.toThrow('The role nonexistent not found');
      expect(authzService.addPermissionForUser).not.toHaveBeenCalled();
    });
  });

  describe('revokePermission', () => {
    it('应该成功撤销角色权限', async () => {
      // Arrange
      const roleName = 'admin';
      const operation: AuthAction = AuthAction.READ_ANY;
      const resource: Resource = Resource.USERS_LIST;

      roleRepository.count.mockResolvedValue(1);
      authzService.hasPermissionForUser.mockResolvedValue(true);
      authzService.deletePermissionForUser.mockResolvedValue(true);

      // Act
      const result = await service.revokePermission(roleName, operation, resource);

      // Assert
      expect(roleRepository.count).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(authzService.hasPermissionForUser).toHaveBeenCalledWith(
        roleName,
        resource,
        operation,
      );
      expect(authzService.deletePermissionForUser).toHaveBeenCalledWith(
        roleName,
        resource,
        operation,
      );
      expect(result).toBe(true);
    });

    it('当角色没有该权限时应该抛出 BadRequestException', async () => {
      // Arrange
      const roleName = 'admin';
      const operation: AuthAction = AuthAction.READ_ANY;
      const resource: Resource = Resource.USERS_LIST;

      roleRepository.count.mockResolvedValue(1);
      authzService.hasPermissionForUser.mockResolvedValue(false);

      // Act & Assert
      await expect(
        service.revokePermission(roleName, operation, resource),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.revokePermission(roleName, operation, resource),
      ).rejects.toThrow(
        "The permission",
      );
      expect(authzService.deletePermissionForUser).not.toHaveBeenCalled();
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const roleName = 'nonexistent';
      const operation: AuthAction = AuthAction.READ_ANY;
      const resource: Resource = Resource.USERS_LIST;

      roleRepository.count.mockResolvedValue(0);

      // Act & Assert
      await expect(
        service.revokePermission(roleName, operation, resource),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.revokePermission(roleName, operation, resource),
      ).rejects.toThrow('The role nonexistent not found');
      expect(authzService.hasPermissionForUser).not.toHaveBeenCalled();
      expect(authzService.deletePermissionForUser).not.toHaveBeenCalled();
    });
  });

  describe('assignedUsers', () => {
    it('应该返回分配给角色的所有用户', async () => {
      // Arrange
      const roleName = 'admin';
      const users = ['user1', 'user2'];

      roleRepository.count.mockResolvedValue(1);
      authzService.getUsersForRole.mockResolvedValue(users);

      // Act
      const result = await service.assignedUsers(roleName);

      // Assert
      expect(roleRepository.count).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(authzService.getUsersForRole).toHaveBeenCalledWith(
        roleName,
        'tenant_default',
      );
      expect(result).toEqual(users);
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const roleName = 'nonexistent';

      roleRepository.count.mockResolvedValue(0);

      // Act & Assert
      await expect(service.assignedUsers(roleName)).rejects.toThrow(
        NotFoundException,
      );
      expect(authzService.getUsersForRole).not.toHaveBeenCalled();
    });
  });

  describe('rolePermissions', () => {
    it('应该返回角色的所有权限', async () => {
      // Arrange
      const roleName = 'admin';
      const permissions = [['user', 'read'], ['user', 'write']];

      roleRepository.count.mockResolvedValue(1);
      authzService.getPermissionsForUser.mockResolvedValue(permissions);

      // Act
      const result = await service.rolePermissions(roleName);

      // Assert
      expect(roleRepository.count).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(authzService.getPermissionsForUser).toHaveBeenCalledWith(roleName);
      expect(result).toEqual(permissions);
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const roleName = 'nonexistent';

      roleRepository.count.mockResolvedValue(0);

      // Act & Assert
      await expect(service.rolePermissions(roleName)).rejects.toThrow(
        NotFoundException,
      );
      expect(authzService.getPermissionsForUser).not.toHaveBeenCalled();
    });
  });

  describe('findPermissionsForRole', () => {
    it('应该返回角色的所有权限', async () => {
      // Arrange
      const roleName = 'admin';
      const permissions = [['user', 'read']];

      roleRepository.count.mockResolvedValue(1);
      authzService.getPermissionsForUser.mockResolvedValue(permissions);

      // Act
      const result = await service.findPermissionsForRole(roleName);

      // Assert
      expect(roleRepository.count).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(authzService.getPermissionsForUser).toHaveBeenCalledWith(roleName);
      expect(result).toEqual(permissions);
    });

    it('当角色不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const roleName = 'nonexistent';

      roleRepository.count.mockResolvedValue(0);

      // Act & Assert
      await expect(service.findPermissionsForRole(roleName)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findPermissionsForRole(roleName)).rejects.toThrow(
        'The role nonexistent not found',
      );
      expect(authzService.getPermissionsForUser).not.toHaveBeenCalled();
    });
  });

  describe('exists', () => {
    it('当角色存在时应该返回 true', async () => {
      // Arrange
      const roleName = 'admin';

      roleRepository.count.mockResolvedValue(1);

      // Act
      const result = await service.exists(roleName);

      // Assert
      expect(roleRepository.count).toHaveBeenCalledWith({
        name: roleName,
        tenantId: 'tenant_default',
      });
      expect(result).toBe(true);
    });

    it('当角色不存在时应该返回 false', async () => {
      // Arrange
      const roleName = 'nonexistent';

      roleRepository.count.mockResolvedValue(0);

      // Act
      const result = await service.exists(roleName);

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('findAllRoles', () => {
    it('应该返回所有角色列表', async () => {
      // Arrange
      const roles = [
        { id: '1', name: 'admin', description: 'Admin role' },
        { id: '2', name: 'user', description: 'User role' },
      ];

      roleRepository.find.mockResolvedValue(roles);

      // Act
      const result = await service.findAllRoles();

      // Assert
      expect(roleRepository.find).toHaveBeenCalledWith(
        { tenantId: 'tenant_default' },
        {
          populate: ['permissions'],
        },
      );
      expect(result).toEqual([
        { id: '1', name: 'admin', description: 'Admin role' },
        { id: '2', name: 'user', description: 'User role' },
      ]);
    });
  });

  describe('findById', () => {
    it('当角色存在时应该返回角色信息', async () => {
      // Arrange
      const roleId = 'role-123';

      roleRepository.findOne.mockResolvedValue({
        ...mockRoleEntity,
        tenantId: 'tenant_default',
      });

      // Act
      const result = await service.findById(roleId);

      // Assert
      expect(roleRepository.findOne).toHaveBeenCalledWith(
        { id: roleId },
        { populate: ['permissions'] },
      );
      expect(result).toEqual({
        id: mockRoleEntity.id,
        name: mockRoleEntity.name,
        description: mockRoleEntity.description || '',
      });
    });

    it('当角色不存在时应该返回 null', async () => {
      // Arrange
      const roleId = 'nonexistent';

      roleRepository.findOne.mockResolvedValue(null);

      // Act
      const result = await service.findById(roleId);

      // Assert
      expect(result).toBeNull();
    });
  });
});

