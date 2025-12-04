/**
 * 资源组枚举。
 *
 * 用于对资源进行分组，比如用户相关、角色相关等。
 */
export enum ResourceGroup {
  USER = 'user',
  ROLE = 'role',
  // ... other resource groups
}

/**
 * 具体资源枚举。
 *
 * 用于在权限系统中标识具体可操作的资源。
 */
export enum Resource {
  USERS_LIST = 'users_list',
  USER_ROLES = 'user_roles',
  USER_PERMISSIONS = 'user_permissions',
  ROLES_LIST = 'roles_list',
  ROLE_PERMISSIONS = 'role_permissions',
}

/**
 * 资源元信息结构。
 *
 * 用于描述资源的显示名称、说明以及层级结构。
 */
export interface ResourceMeta {
  name: ResourceGroup | Resource;
  displayName?: string;
  description?: string;
  isGroup: boolean;
  children?: ResourceMeta[];
}

/**
 * 预置的资源元信息树。
 *
 * 包含用户与角色相关的所有资源节点。
 */
export const Resources: ResourceMeta[] = [
  {
    name: ResourceGroup.USER,
    displayName: 'User',
    isGroup: true,
    children: [
      {
        name: Resource.USERS_LIST,
        displayName: 'Users List',
        description: 'Users list',
        isGroup: false,
      },
      {
        name: Resource.USER_ROLES,
        displayName: 'User Roles',
        description: 'Roles owned by user',
        isGroup: false,
      },
      {
        name: Resource.USER_PERMISSIONS,
        displayName: 'User Permissions',
        description: 'Permissions owned by user',
        isGroup: false,
      },
    ],
  },
  {
    name: ResourceGroup.ROLE,
    displayName: 'Role',
    isGroup: true,
    children: [
      {
        name: Resource.ROLES_LIST,
        displayName: 'Roles List',
        description: 'Roles List',
        isGroup: false,
      },
      {
        name: Resource.ROLE_PERMISSIONS,
        displayName: 'Role Permission',
        description: 'Role Permission',
        isGroup: false,
      },
    ],
  },
];
