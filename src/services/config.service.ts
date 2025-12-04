import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';
import {
  AppConfig,
  DatabaseConfig,
  JwtConfig,
  CasbinConfig,
  LogConfig,
  SecurityConfig,
  AllConfig,
} from '../config/config.interface';

@Injectable()
export class ConfigService {
  constructor(private readonly configService: NestConfigService) {}

  /**
   * 获取应用配置
   */
  get app(): AppConfig {
    return {
      nodeEnv: this.configService.get<string>('NODE_ENV', 'development'),
      port: this.configService.get<number>('PORT', 3000),
      appName: this.configService.get<string>('APP_NAME', 'nest-authz-example'),
      appVersion: this.configService.get<string>('APP_VERSION', '1.0.0'),
    };
  }

  /**
   * 获取数据库配置
   */
  get database(): DatabaseConfig {
    return {
      type: this.configService.get<'postgres' | 'mysql' | 'sqlite'>(
        'DATABASE_TYPE',
        'postgres',
      ),
      host: this.configService.get<string>('DATABASE_HOST'),
      port: this.configService.get<number>('DATABASE_PORT', 5432),
      username: this.configService.get<string>('DATABASE_USERNAME'),
      password: this.configService.get<string>('DATABASE_PASSWORD'),
      database: this.configService.get<string>('DATABASE_NAME'),
      synchronize: this.configService.get<boolean>('DATABASE_SYNCHRONIZE', false),
      logging: this.configService.get<boolean>('DATABASE_LOGGING', false),
      maxConnections: this.configService.get<number>(
        'DATABASE_MAX_CONNECTIONS',
        10,
      ),
    };
  }

  /**
   * 获取JWT配置
   */
  get jwt(): JwtConfig {
    return {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '1h'),
      refreshSecret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      refreshExpiresIn: this.configService.get<string>(
        'JWT_REFRESH_EXPIRES_IN',
        '7d',
      ),
      issuer: this.configService.get<string>(
        'JWT_ISSUER',
        'nest-authz-example',
      ),
      audience: this.configService.get<string>(
        'JWT_AUDIENCE',
        'nest-authz-users',
      ),
    };
  }

  /**
   * 获取Casbin配置
   */
  get casbin(): CasbinConfig {
    return {
      modelPath: this.configService.get<string>('CASBIN_MODEL_PATH', 'model.conf'),
      policyPath: this.configService.get<string>(
        'CASBIN_POLICY_PATH',
        'policy.csv',
      ),
      watch: this.configService.get<boolean>('CASBIN_WATCH', false),
    };
  }

  /**
   * 获取日志配置
   */
  get log(): LogConfig {
    return {
      level: this.configService.get<string>('LOG_LEVEL', 'info'),
      fileEnabled: this.configService.get<boolean>('LOG_FILE_ENABLED', false),
      filePath: this.configService.get<string>('LOG_FILE_PATH', 'logs/app.log'),
    };
  }

  /**
   * 获取安全配置
   */
  get security(): SecurityConfig {
    return {
      rateLimitTtl: this.configService.get<number>('RATE_LIMIT_TTL', 60),
      rateLimitMax: this.configService.get<number>('RATE_LIMIT_MAX', 100),
      passwordMinLength: this.configService.get<number>(
        'PASSWORD_MIN_LENGTH',
        8,
      ),
      passwordRequireUppercase: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_UPPERCASE',
        true,
      ),
      passwordRequireLowercase: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_LOWERCASE',
        true,
      ),
      passwordRequireNumber: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_NUMBER',
        true,
      ),
      passwordRequireSpecial: this.configService.get<boolean>(
        'PASSWORD_REQUIRE_SPECIAL',
        true,
      ),
    };
  }

  /**
   * 获取CORS配置
   */
  get cors() {
    const origin = this.configService.get<string>('CORS_ORIGIN', '*');
    return {
      origin: origin === '*' ? '*' : origin.split(','),
      credentials: this.configService.get<boolean>('CORS_CREDENTIALS', true),
    };
  }

  /**
   * 获取完整配置
   */
  get all(): AllConfig {
    return {
      app: this.app,
      database: this.database,
      jwt: this.jwt,
      casbin: this.casbin,
      log: this.log,
      security: this.security,
      cors: this.cors,
    };
  }

  /**
   * 环境判断方法
   */
  isDevelopment(): boolean {
    return this.app.nodeEnv === 'development';
  }

  isProduction(): boolean {
    return this.app.nodeEnv === 'production';
  }

  isTest(): boolean {
    return this.app.nodeEnv === 'test';
  }

  isStaging(): boolean {
    return this.app.nodeEnv === 'staging';
  }

  /**
   * 获取原始配置值（用于特殊场景）
   */
  get<T = any>(key: string, defaultValue?: T): T {
    return this.configService.get<T>(key, defaultValue);
  }

  // 向后兼容的方法
  get nodeEnv(): string {
    return this.app.nodeEnv;
  }

  get port(): number {
    return this.app.port;
  }

  get jwtSecret(): string {
    return this.jwt.secret;
  }

  get jwtExpiresIn(): string {
    return this.jwt.expiresIn;
  }

  get jwtRefreshSecret(): string {
    return this.jwt.refreshSecret;
  }

  get jwtRefreshExpiresIn(): string {
    return this.jwt.refreshExpiresIn;
  }

  get databaseConfig() {
    return this.database;
  }

  async getAuthConfig() {
    return {
      model: this.casbin.modelPath,
      policy: this.casbin.policyPath,
    };
  }

  get logLevel(): string {
    return this.log.level;
  }
}
