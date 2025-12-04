import { AddRolePermissionInput } from '../dto/add-role-permission.input';
import {
  Controller,
  Get,
  UseGuards,
  Param,
  Post,
  Body,
  NotFoundException,
} from '@nestjs/common';
import { RoleService } from '../services/role.service';

import {
  AuthZGuard,
  AuthActionVerb,
  AuthPossession,
  UsePermissions,
} from '../nest-authz';

import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

import { Role } from '../interfaces';

import { Resource, ResourceGroup } from '../resources';

import { CreateRoleInput } from '../dto/create-role.input';
import { v4 as uuidv4 } from 'uuid';

/**
 * 角色资源相关控制器。
 *
 * 提供角色列表、角色创建以及角色权限管理等接口。
 */
@ApiTags('Role')
@ApiBearerAuth('JWT-auth')
@Controller()
export class RoleController {
  constructor(private readonly roleSrv: RoleService) {}

  /**
   * 查询所有角色。
   *
   * @returns 角色数组
   */
  @ApiOperation({
    summary: 'Find all roles',
  })
  @Get('roles')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.READ,
    resource: Resource.ROLES_LIST,
    possession: AuthPossession.ANY,
  })
  async findAllRoles() {
    return await this.roleSrv.findAllRoles();
  }

  /**
   * 创建新角色。
   *
   * @param role - 创建角色请求体
   */
  @ApiOperation({
    summary: 'Create a new role',
  })
  @Post('roles')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.CREATE,
    resource: ResourceGroup.USER,
    possession: AuthPossession.ANY,
  })
  async createRole(@Body() role: CreateRoleInput) {
    const data: Role = Object.assign(
      {
        id: uuidv4(),
      },
      role,
    );
    return this.roleSrv.addRole(data);
  }

  /**
   * 获取指定角色已拥有的所有权限。
   *
   * @param id - 角色 ID
   * @returns 权限列表
   *
   * @throws NotFoundException 当角色不存在时抛出
   */
  @ApiOperation({
    summary: 'Get all permissions assigned to the given role',
  })
  @Get('/roles/:id/permissions')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.READ,
    resource: Resource.ROLE_PERMISSIONS,
    possession: AuthPossession.ANY,
  })
  async findRolePermissions(@Param('id') id: string) {
    const role = await this.roleSrv.findById(id);

    if (!role) {
      throw new NotFoundException('The role not found');
    }
    return this.roleSrv.findPermissionsForRole(role.name);
  }

  /**
   * 为指定角色添加一条权限。
   *
   * @param id - 角色 ID
   * @param addPermissionDto - 授权请求体
   * @returns 授权结果
   *
   * @throws NotFoundException 当角色不存在时抛出
   */
  @ApiOperation({
    summary: 'Grant a permission to the given role',
  })
  @Post('/roles/:id/permissions')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.CREATE,
    resource: Resource.ROLE_PERMISSIONS,
    possession: AuthPossession.ANY,
  })
  async addRolePermission(
    @Param('id') id: string,
    @Body() addPermissionDto: AddRolePermissionInput,
  ) {
    const role = await this.roleSrv.findById(id);

    if (!role) {
      throw new NotFoundException('The role not found');
    }

    const { operation, resource } = addPermissionDto;
    return this.roleSrv.grantPermission(role.name, operation, resource);
  }
}
