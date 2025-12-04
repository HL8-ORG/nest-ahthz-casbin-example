import {
  Controller,
  Get,
  UseGuards,
  Param,
  Post,
  Delete,
  Body,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { RoleService, UserService } from '../services';

import {
  AuthZGuard,
  AuthActionVerb,
  AuthPossession,
  UsePermissions,
} from '../nest-authz';

import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

import { AssignUserRoleInput } from '../dto/assign-user-role.input';

import { Resource } from '../resources';

@ApiTags('UserRole')
@ApiBearerAuth('JWT-auth')
@Controller()
export class UserRoleController {
  constructor(
    private readonly usersSrv: UserService,
    private readonly roleSrv: RoleService,
  ) {}

  /**
   * 获取指定用户拥有的所有角色。
   *
   * 只有具备读取任意用户角色的权限，或满足 `isOwn` 判定为资源所有人的用户才可访问。
   *
   * @param id - 用户 ID
   * @returns 角色名称列表
   *
   * @throws NotFoundException 当用户不存在时抛出
   */
  @ApiOperation({
    summary: 'Get all roles owned by the given user',
  })
  @Get('/users/:id/roles')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.READ,
    resource: Resource.USER_ROLES,
    possession: AuthPossession.OWN_ANY,
    isOwn: (ctx): boolean => {
      const request = ctx.switchToHttp().getRequest<{ user: { id: string }; params: { id: string } }>();
      return Number(request.user.id) === Number(request.params.id);
    },
  })
  async findUserRoles(@Param('id') id: string) {
    const user = await this.usersSrv.findById(id);

    if (!user) {
      throw new NotFoundException('The user not found');
    }

    return this.usersSrv.assignedRoles(user.username);
  }

  /**
   * 为指定用户分配角色。
   *
   * @param id - 用户 ID
   * @param role - 要分配的角色名称
   *
   * @throws NotFoundException 当用户不存在时抛出
   * @throws BadRequestException 当尝试修改内置 root 用户角色时抛出
   */
  @ApiOperation({
    summary: 'Assign a role to the given user',
  })
  @Post('/users/:id/roles')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.CREATE,
    resource: Resource.USER_ROLES,
    possession: AuthPossession.ANY,
  })
  async assignUserRole(
    @Param('id') id: string,
    @Body() role: AssignUserRoleInput,
  ) {
    const user = await this.usersSrv.findById(id);

    if (!user) {
      throw new NotFoundException('The user not found');
    }

    if (user.username === 'root') {
      throw new BadRequestException(
        'Built in root user role can not be changed',
      );
    }

    return this.roleSrv.assignUser(user.username, role.roleName);
  }

  /**
   * 删除指定用户已拥有的某个角色。
   *
   * @param id - 用户 ID
   * @param roleId - 角色 ID
   *
   * @throws NotFoundException 当用户或角色不存在时抛出
   */
  @ApiOperation({
    summary: 'Delete one of the roles owned by a given user',
  })
  @Delete('/users/:id/roles/:roleId')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.DELETE,
    resource: Resource.USER_ROLES,
    possession: AuthPossession.ANY,
  })
  async deAssignUserRole(
    @Param('id') id: string,
    @Param('roleId') roleId: string,
  ) {
    const [user, role] = await Promise.all([
      this.usersSrv.findById(id),
      this.roleSrv.findById(roleId),
    ]);

    if (!user) {
      throw new NotFoundException('The user not found');
    }

    if (!role) {
      throw new NotFoundException('The role not found');
    }

    return this.roleSrv.deAssignUser(user.username, role.name);
  }

  /**
   * 根据过滤条件批量删除指定用户拥有的角色。
   *
   * 当前示例中尚未实现，调用会直接抛出异常。
   *
   * @param id - 用户 ID
   * @param where - 过滤条件
   *
   * @throws BadRequestException 始终抛出，表示方法未实现
   */
  @ApiOperation({
    summary: 'Delete roles owned by a given user according to the where filter',
  })
  @Delete('/users/:id/roles')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.DELETE,
    resource: Resource.USER_ROLES,
    possession: AuthPossession.ANY,
  })
  async deAssignUserRoles() {
    throw new BadRequestException('The method not implemented');
  }
}
