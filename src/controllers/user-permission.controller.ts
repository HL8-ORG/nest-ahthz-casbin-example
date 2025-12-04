import {
  Controller,
  Get,
  UseGuards,
  Param,
  NotFoundException,
} from '@nestjs/common';
import { UserService } from '../services/user.service';
import {
  AuthZGuard,
  AuthActionVerb,
  AuthPossession,
  UsePermissions,
} from '../nest-authz';

import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

import { Resource } from '../resources';

@ApiTags('UserPermission')
@ApiBearerAuth('JWT-auth')
@Controller()
export class UserPermissionController {
  constructor(private readonly usersSrv: UserService) {}

  /**
   * 获取指定用户拥有的所有权限。
   *
   * - 若用户为内置 `root` 超级管理员，则直接返回 `*`；
   * - 否则从 RBAC 系统中查询用户的隐式权限。
   *
   * @param id - 用户 ID
   * @returns 权限列表
   *
   * @throws NotFoundException 当用户不存在时抛出
   */
  @ApiOperation({
    summary: 'Get all permissions owned by the given user',
  })
  @Get('/users/:id/permissions')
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
  async findUserPermissions(@Param('id') id: string) {
    const user = await this.usersSrv.findById(id);

    if (!user) {
      throw new NotFoundException('The user not found');
    }

    if (user.username === 'root') {
      // built-in superuser with all permissions
      return ['*'];
    }

    return this.usersSrv.userPermissions(user.username);
  }
}
