import { Controller, Post, Body } from '@nestjs/common';
import uuid = require('uuid');

import { AuthService } from '../services/auth.service';

import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { LoginInput } from '../dto/login.input';
import { RegisterInput } from '../dto/register.input';
import { User } from '../interfaces';

/**
 * 认证相关接口控制器。
 *
 * 提供登录与注册两个 HTTP 接口。
 */
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authSrv: AuthService) {}

  /**
   * 用户登录接口。
   *
   * @param credentials - 登录请求体，包含用户名和密码
   * @returns 登录结果与访问令牌
   */
  @ApiOperation({
    summary: 'User login',
  })
  @Post('login')
  async login(@Body() credentials: LoginInput) {
    return this.authSrv.login(credentials.username, credentials.password);
  }

  /**
   * 用户注册接口。
   *
   * @param userDto - 注册请求体，包含用户名和密码
   * @returns 注册结果
   */
  @ApiOperation({
    summary: 'User register',
  })
  @Post('register')
  async register(@Body() userDto: RegisterInput) {
    const data: User = Object.assign({ id: uuid.v1() }, userDto);
    return this.authSrv.register(data);
  }
}
