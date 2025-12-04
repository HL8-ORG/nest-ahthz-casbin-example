import { Module, ExecutionContext, MiddlewareConsumer, NestModule } from '@nestjs/common';
import * as casbin from 'casbin';

import { AppController } from './controllers/app.controller';
import { UserController } from './controllers/user.controller';
import { RoleController } from './controllers/role.controller';
import { AuthController } from './controllers/auth.controller';
import { UserPermissionController } from './controllers/user-permission.controller';
import { UserRoleController } from './controllers/user-role.controller';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware';

import { AuthZModule, AUTHZ_ENFORCER } from './nest-authz';
import { PassportModule } from '@nestjs/passport';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { ConfigModule } from './config.module';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { User, Role as RoleEntity, Permission as PermissionEntity } from './entities';
import { getMikroOrmConfig } from './mikro-orm.config';
import MikroORMAdapter from './mikro-orm-adapter';
import { MikroORM } from '@mikro-orm/core';

import {
  AuthService,
  UserService,
  RoleService,
  JwtStrategy,
  ConfigService,
  PasswordService,
  TenantContextService,
} from './services';

/**
 * 应用根模块。
 *
 * - 注册控制器与服务；
 * - 集成 JWT 认证与 `nest-authz` 授权模块；
 * - 通过 `casbin` 创建 RBAC 访问控制的 enforcer。
 */
@Module({
  imports: [
    ConfigModule,
    MikroOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => getMikroOrmConfig(configService),
      inject: [ConfigService],
    }),
    MikroOrmModule.forFeature([User, RoleEntity, PermissionEntity]),
    PassportModule.register({
      defaultStrategy: 'jwt',
    }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService): JwtModuleOptions => {
        return {
          secret: configService.jwtSecret,
          signOptions: {
            expiresIn: configService.jwtExpiresIn,
            issuer: 'nest-authz-example',
            audience: 'nest-authz-users',
          } as any, // 临时类型断言，expiresIn 字符串类型在运行时是有效的
        };
      },
      inject: [ConfigService],
    }),
    AuthZModule.register({
      imports: [ConfigModule],
      enforcerProvider: {
        provide: AUTHZ_ENFORCER,
        useFactory: async (configSrv: ConfigService, orm: MikroORM) => {
          const config = await configSrv.getAuthConfig();
          // 使用数据库适配器替代文件策略
          const adapter = await MikroORMAdapter.newAdapter({ connection: orm });
          const enforcer = await casbin.newEnforcer(config.model, adapter);
          return enforcer;
        },
        inject: [ConfigService, MikroORM],
      },
      userFromContext: (ctx: ExecutionContext) => {
        const request = ctx.switchToHttp().getRequest();
        // 返回用户对象，AuthZGuard 会从中提取 username
        return request.user;
      },
    }),
  ],
  controllers: [
    AppController,
    AuthController,
    UserController,
    RoleController,
    UserRoleController,
    UserPermissionController,
  ],
  providers: [AuthService, UserService, JwtStrategy, RoleService, PasswordService, TenantContextService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // 在开发环境中启用请求日志中间件
    if (process.env.NODE_ENV !== 'production') {
      consumer.apply(RequestLoggerMiddleware).forRoutes('*');
    }
  }
}
