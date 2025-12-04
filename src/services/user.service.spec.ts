import { Test, TestingModule } from '@nestjs/testing';
import { EntityManager } from '@mikro-orm/core';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import {
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { UserService } from './user.service';
import { AuthZRBACService } from '../nest-authz';
import { PasswordService } from './password.service';
import { TenantContextService } from './tenant-context.service';
import { User } from '../interfaces';
import { User as UserEntity } from '../entities/user.entity';

/**
 * UserService 单元测试套件
 *
 * 测试用户服务的所有功能，包括：
 * - 用户创建
 * - 用户删除
 * - 用户查询
 * - 角色和权限查询
 * - 凭证验证
 */
describe('UserService', () => {
  let service: UserService;
  let userRepository: any;
  let entityManager: jest.Mocked<EntityManager>;
  let authzService: jest.Mocked<AuthZRBACService>;
  let passwordService: jest.Mocked<PasswordService>;
  let tenantContextService: jest.Mocked<TenantContextService>;

  const mockUserEntity: Partial<UserEntity> = {
    id: 'user-123',
    username: 'testuser',
    password: 'hashed-password',
    isActive: true,
    roles: {
      loadItems: jest.fn().mockResolvedValue([]),
      getItems: jest.fn().mockReturnValue([]),
    } as any,
  };

  const mockUser: User = {
    id: 'user-123',
    username: 'testuser',
  };

  beforeEach(async () => {
    // 创建 mock 对象
    const mockUserRepository = {
      findOne: jest.fn(),
      findAll: jest.fn(),
      find: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    };

    const mockEntityManager = {
      persistAndFlush: jest.fn(),
      removeAndFlush: jest.fn(),
    };

    const mockAuthzService = {
      deleteUser: jest.fn(),
      getImplicitRolesForUser: jest.fn(),
      getImplicitPermissionsForUser: jest.fn(),
    };

    const mockPasswordService = {
      hashPassword: jest.fn(),
      comparePassword: jest.fn(),
    };

    const mockTenantContextService = {
      getTenantId: jest.fn().mockReturnValue('tenant_default'),
      getTenantIdFromRequest: jest.fn().mockReturnValue('tenant_default'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: getRepositoryToken(UserEntity),
          useValue: mockUserRepository,
        },
        {
          provide: EntityManager,
          useValue: mockEntityManager,
        },
        {
          provide: AuthZRBACService,
          useValue: mockAuthzService,
        },
        {
          provide: PasswordService,
          useValue: mockPasswordService,
        },
        {
          provide: TenantContextService,
          useValue: mockTenantContextService,
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
    userRepository = module.get(getRepositoryToken(UserEntity));
    entityManager = module.get(EntityManager);
    authzService = module.get(AuthZRBACService);
    passwordService = module.get(PasswordService);
    tenantContextService = module.get(TenantContextService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(service).toBeDefined();
  });

  describe('addUser', () => {
    it('应该成功创建新用户', async () => {
      // Arrange
      const newUser: User = {
        id: 'new-user-123',
        username: 'newuser',
        password: 'password123',
      };
      const hashedPassword = 'hashed-password-123';

      userRepository.findOne.mockResolvedValue(null);
      userRepository.create.mockReturnValue(mockUserEntity);
      passwordService.hashPassword.mockResolvedValue(hashedPassword);
      entityManager.persistAndFlush.mockResolvedValue(undefined);

      // Act
      const result = await service.addUser(newUser);

      // Assert
      expect(userRepository.findOne).toHaveBeenCalledWith({
        username: newUser.username,
        tenantId: 'tenant_default',
      });
      expect(passwordService.hashPassword).toHaveBeenCalledWith(
        newUser.password,
      );
      expect(userRepository.create).toHaveBeenCalledWith({
        username: newUser.username,
        password: hashedPassword,
        isActive: true,
        tenantId: 'tenant_default',
      });
      expect(entityManager.persistAndFlush).toHaveBeenCalled();
      expect(result).toEqual(mockUserEntity);
    });

    it('当用户名已存在时应该抛出 BadRequestException', async () => {
      // Arrange
      const newUser: User = {
        id: 'new-user-123',
        username: 'existinguser',
        password: 'password123',
      };

      userRepository.findOne.mockResolvedValue(mockUserEntity);

      // Act & Assert
      await expect(service.addUser(newUser)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.addUser(newUser)).rejects.toThrow(
        'The user existinguser already exists.',
      );
      expect(passwordService.hashPassword).not.toHaveBeenCalled();
      expect(userRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('deleteUser', () => {
    it('应该成功删除用户', async () => {
      // Arrange
      const username = 'testuser';
      const deleteResult = true;

      userRepository.findOne.mockResolvedValue(mockUserEntity);
      entityManager.removeAndFlush.mockResolvedValue(undefined);
      authzService.deleteUser.mockResolvedValue(deleteResult);

      // Act
      const result = await service.deleteUser(username);

      // Assert
      expect(userRepository.findOne).toHaveBeenCalledWith({
        username,
        tenantId: 'tenant_default',
      });
      expect(entityManager.removeAndFlush).toHaveBeenCalledWith(mockUserEntity);
      expect(authzService.deleteUser).toHaveBeenCalledWith(username);
      expect(result).toBe(deleteResult);
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const username = 'nonexistent';

      userRepository.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.deleteUser(username)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.deleteUser(username)).rejects.toThrow(
        'The user nonexistent not found.',
      );
      expect(entityManager.removeAndFlush).not.toHaveBeenCalled();
      expect(authzService.deleteUser).not.toHaveBeenCalled();
    });
  });

  describe('assignedRoles', () => {
    it('应该返回用户的所有角色（包括数据库和 Casbin 角色）', async () => {
      // Arrange
      const username = 'testuser';
      const dbRoles = [{ name: 'admin' }, { name: 'user' }];
      const casbinRoles = ['super-admin'];

      // 模拟角色包含 tenantId（用于过滤）
      const dbRolesWithTenant = dbRoles.map((role) => ({
        ...role,
        tenantId: 'tenant_default',
      }));

      const userWithRoles = {
        ...mockUserEntity,
        roles: {
          loadItems: jest.fn().mockResolvedValue(dbRolesWithTenant),
          getItems: jest.fn().mockReturnValue(dbRolesWithTenant),
        } as any,
      };

      userRepository.findOne.mockResolvedValue(userWithRoles);
      authzService.getImplicitRolesForUser.mockResolvedValue(casbinRoles);

      // Act
      const result = await service.assignedRoles(username);

      // Assert
      expect(userRepository.findOne).toHaveBeenCalledWith(
        { username, tenantId: 'tenant_default' },
        { populate: ['roles'] },
      );
      expect(authzService.getImplicitRolesForUser).toHaveBeenCalledWith(
        username,
        'tenant_default',
      );
      expect(result).toEqual(['admin', 'user', 'super-admin']);
    });

    it('应该去重合并的角色列表', async () => {
      // Arrange
      const username = 'testuser';
      const dbRoles = [{ name: 'admin' }];
      const casbinRoles = ['admin', 'user'];

      // 模拟角色包含 tenantId（用于过滤）
      const dbRolesWithTenant = dbRoles.map((role) => ({
        ...role,
        tenantId: 'tenant_default',
      }));

      const userWithRoles = {
        ...mockUserEntity,
        roles: {
          loadItems: jest.fn().mockResolvedValue(dbRolesWithTenant),
          getItems: jest.fn().mockReturnValue(dbRolesWithTenant),
        } as any,
      };

      userRepository.findOne.mockResolvedValue(userWithRoles);
      authzService.getImplicitRolesForUser.mockResolvedValue(casbinRoles);

      // Act
      const result = await service.assignedRoles(username);

      // Assert
      expect(result).toEqual(['admin', 'user']);
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const username = 'nonexistent';

      userRepository.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.assignedRoles(username)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.assignedRoles(username)).rejects.toThrow(
        'The user nonexistent not found.',
      );
    });
  });

  describe('userPermissions', () => {
    it('应该返回用户的所有权限', async () => {
      // Arrange
      const username = 'testuser';
      const permissions = [['user', 'read'], ['user', 'write']];

      userRepository.findOne.mockResolvedValue(mockUserEntity);
      authzService.getImplicitPermissionsForUser.mockResolvedValue(permissions);

      // Act
      const result = await service.userPermissions(username);

      // Assert
      expect(userRepository.findOne).toHaveBeenCalledWith({
        username,
        tenantId: 'tenant_default',
      });
      expect(authzService.getImplicitPermissionsForUser).toHaveBeenCalledWith(
        username,
        'tenant_default',
      );
      expect(result).toEqual(permissions);
    });

    it('当用户不存在时应该抛出 NotFoundException', async () => {
      // Arrange
      const username = 'nonexistent';

      userRepository.findOne.mockResolvedValue(null);

      // Act & Assert
      await expect(service.userPermissions(username)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.userPermissions(username)).rejects.toThrow(
        'The user nonexistent not found.',
      );
    });
  });

  describe('exists', () => {
    it('当用户存在时应该返回 true', async () => {
      // Arrange
      const username = 'testuser';

      userRepository.count.mockResolvedValue(1);

      // Act
      const result = await service.exists(username);

      // Assert
      expect(userRepository.count).toHaveBeenCalledWith({
        username,
        tenantId: 'tenant_default',
      });
      expect(result).toBe(true);
    });

    it('当用户不存在时应该返回 false', async () => {
      // Arrange
      const username = 'nonexistent';

      userRepository.count.mockResolvedValue(0);

      // Act
      const result = await service.exists(username);

      // Assert
      expect(userRepository.count).toHaveBeenCalledWith({
        username,
        tenantId: 'tenant_default',
      });
      expect(result).toBe(false);
    });
  });

  describe('findAll', () => {
    it('应该返回所有用户列表（不包含密码）', async () => {
      // Arrange
      const users = [
        { id: '1', username: 'user1', password: 'pwd1' },
        { id: '2', username: 'user2', password: 'pwd2' },
      ];

      userRepository.find.mockResolvedValue(users);

      // Act
      const result = await service.findAll();

      // Assert
      expect(userRepository.find).toHaveBeenCalledWith(
        { tenantId: 'tenant_default' },
        {
          populate: ['roles'],
          fields: [
            'id',
            'username',
            'email',
            'fullName',
            'isActive',
            'createdAt',
            'updatedAt',
          ],
        },
      );
      expect(result).toEqual([
        { id: '1', username: 'user1' },
        { id: '2', username: 'user2' },
      ]);
    });
  });

  describe('findById', () => {
    it('当用户存在时应该返回用户信息', async () => {
      // Arrange
      const userId = 'user-123';

      userRepository.findOne.mockResolvedValue(mockUserEntity);

      // Act
      const result = await service.findById(userId);

      // Assert
      expect(userRepository.findOne).toHaveBeenCalledWith(
        { id: userId },
        { populate: ['roles'] },
      );
      expect(result).toEqual({
        id: mockUserEntity.id,
        username: mockUserEntity.username,
      });
    });

    it('当用户不存在时应该返回 null', async () => {
      // Arrange
      const userId = 'nonexistent';

      userRepository.findOne.mockResolvedValue(null);

      // Act
      const result = await service.findById(userId);

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('findByUserName', () => {
    it('当用户存在时应该返回用户信息', async () => {
      // Arrange
      const username = 'testuser';

      userRepository.findOne.mockResolvedValue(mockUserEntity);

      // Act
      const result = await service.findByUserName(username);

      // Assert
      expect(userRepository.findOne).toHaveBeenCalledWith(
        { username, tenantId: 'tenant_default' },
        { populate: ['roles'] },
      );
      expect(result).toEqual({
        id: mockUserEntity.id,
        username: mockUserEntity.username,
      });
    });

    it('当用户不存在时应该返回 null', async () => {
      // Arrange
      const username = 'nonexistent';

      userRepository.findOne.mockResolvedValue(null);

      // Act
      const result = await service.findByUserName(username);

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('verifyCredentials', () => {
    it('当凭证正确时应该返回用户信息', async () => {
      // Arrange
      const username = 'testuser';
      const password = 'password123';

      userRepository.findOne.mockResolvedValue(mockUserEntity);
      passwordService.comparePassword.mockResolvedValue(true);

      // Act
      const result = await service.verifyCredentials(username, password);

      // Assert
      expect(userRepository.findOne).toHaveBeenCalledWith({
        username,
        tenantId: 'tenant_default',
        isActive: true,
      });
      expect(passwordService.comparePassword).toHaveBeenCalledWith(
        password,
        mockUserEntity.password,
      );
      expect(result).toEqual({
        id: mockUserEntity.id,
        username: mockUserEntity.username,
      });
    });

    it('当用户不存在时应该返回 null', async () => {
      // Arrange
      const username = 'nonexistent';
      const password = 'password123';

      userRepository.findOne.mockResolvedValue(null);

      // Act
      const result = await service.verifyCredentials(username, password);

      // Assert
      expect(result).toBeNull();
      expect(passwordService.comparePassword).not.toHaveBeenCalled();
    });

    it('当用户未激活时应该返回 null', async () => {
      // Arrange
      const username = 'inactiveuser';
      const password = 'password123';

      userRepository.findOne.mockResolvedValue(null);

      // Act
      const result = await service.verifyCredentials(username, password);

      // Assert
      expect(result).toBeNull();
      expect(passwordService.comparePassword).not.toHaveBeenCalled();
    });

    it('当密码错误时应该返回 null', async () => {
      // Arrange
      const username = 'testuser';
      const password = 'wrongpassword';

      userRepository.findOne.mockResolvedValue(mockUserEntity);
      passwordService.comparePassword.mockResolvedValue(false);

      // Act
      const result = await service.verifyCredentials(username, password);

      // Assert
      expect(passwordService.comparePassword).toHaveBeenCalledWith(
        password,
        mockUserEntity.password,
      );
      expect(result).toBeNull();
    });
  });
});

