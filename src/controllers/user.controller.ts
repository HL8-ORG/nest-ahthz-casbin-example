import {
  Controller,
  Get,
  UseGuards,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { UserService } from '../services/user.service';
import {
  AuthZGuard,
  AuthActionVerb,
  AuthPossession,
  UsePermissions,
  AuthZRBACService,
  AUTHZ_ENFORCER,
} from '../nest-authz';
import { Inject } from '@nestjs/common';
import * as casbin from 'casbin';

import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

import { Resource } from '../resources';

import { FastifyRequest } from 'fastify';

/**
 * 用户资源相关控制器。
 *
 * 提供用户列表查询、当前登录用户信息查询等接口。
 */
@ApiTags('User')
@ApiBearerAuth('JWT-auth')
@Controller()
export class UserController {
  constructor(
    private readonly usersSrv: UserService,
    private readonly rbacSrv: AuthZRBACService,
    @Inject(AUTHZ_ENFORCER) private readonly enforcer: casbin.Enforcer,
  ) {}

  /**
   * 查询所有用户。
   *
   * 需要具备读取任意用户列表的权限。
   *
   * @returns 用户数组
   */
  @ApiOperation({
    summary: 'Find all users',
  })
  @Get('users')
  @UseGuards(AuthGuard(), AuthZGuard)
  @UsePermissions({
    action: AuthActionVerb.READ,
    resource: Resource.USERS_LIST,
    possession: AuthPossession.ANY,
  })
  async findUsers() {
    return await this.usersSrv.findAll();
  }

  /**
   * 获取当前登录用户的信息。
   *
   * @param request - Fastify 请求对象
   * @returns 当前用户对象
   */
  @ApiOperation({
    summary: 'Get own info',
  })
  @Get('users/me')
  @UseGuards(AuthGuard())
  async printCurrentUser(@Req() request: FastifyRequest) {
    return (request as FastifyRequest & { user: unknown }).user;
  }

  /**
   * 查询所有用户，并在控制器内直接使用 `AuthZRBACService` 做权限控制示例。
   *
   * @param request - Fastify 请求对象
   * @returns 用户数组
   *
   * @throws UnauthorizedException 当当前用户不具备读取用户列表权限时抛出
   */
  @ApiOperation({
    summary: 'Find all users, inject and use `AuthzRBACService`',
  })
  @UseGuards(AuthGuard())
  @Get('all-users')
  async findAllUsers(@Req() request: FastifyRequest) {
    const user = (request as FastifyRequest & { user: { username: string; tenantId: string } }).user;
    const username = user.username;
    const tenantId = user.tenantId || 'tenant_default';
    
    // 检查用户是否有读取用户列表的权限
    // 策略格式: p, superuser, tenant_default, user, read:any
    // 角色分配: g, alice, superuser, tenant_default
    // 所以 alice 通过 superuser 角色应该有 user:read:any 权限
    // 由于模型支持 domain，需要使用 enforce 方法并传递 domain
    // enforce 的参数格式: (username, domain, resource, action)
    const isPermitted = await this.enforcer.enforce(username, tenantId, 'user', 'read:any');
    if (!isPermitted) {
      throw new UnauthorizedException(
        `You are not authorized to read users list. User: ${username} does not have permission for user:read:any in tenant ${tenantId}`,
      );
    }
    // A user can not reach this point if he/she is not granted for permission read users
    return await this.usersSrv.findAll();
  }
}
