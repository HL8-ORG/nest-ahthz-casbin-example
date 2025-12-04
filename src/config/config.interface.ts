/**
 * 应用配置接口
 */
export interface AppConfig {
  nodeEnv: string;
  port: number;
  appName: string;
  appVersion: string;
}

/**
 * 数据库配置接口
 */
export interface DatabaseConfig {
  type: 'postgres' | 'mysql' | 'sqlite';
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  synchronize: boolean;
  logging: boolean;
  maxConnections: number;
}

/**
 * JWT配置接口
 */
export interface JwtConfig {
  secret: string;
  expiresIn: string;
  refreshSecret: string;
  refreshExpiresIn: string;
  issuer: string;
  audience: string;
}

/**
 * Casbin配置接口
 */
export interface CasbinConfig {
  modelPath: string;
  policyPath: string;
  watch: boolean;
}

/**
 * 日志配置接口
 */
export interface LogConfig {
  level: string;
  fileEnabled: boolean;
  filePath: string;
}

/**
 * 安全配置接口
 */
export interface SecurityConfig {
  rateLimitTtl: number;
  rateLimitMax: number;
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireLowercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSpecial: boolean;
}

/**
 * 完整配置接口
 */
export interface AllConfig {
  app: AppConfig;
  database: DatabaseConfig;
  jwt: JwtConfig;
  casbin: CasbinConfig;
  log: LogConfig;
  security: SecurityConfig;
  cors: {
    origin: string | string[];
    credentials: boolean;
  };
}

