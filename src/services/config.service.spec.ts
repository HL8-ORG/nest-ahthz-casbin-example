import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ConfigService as AppConfigService } from './config.service';

/**
 * ConfigService 单元测试套件
 *
 * 测试配置服务的所有功能，包括：
 * - 各种配置项的获取
 * - 环境判断方法
 * - 配置值的默认值处理
 */
describe('ConfigService', () => {
  let service: AppConfigService;
  let nestConfigService: jest.Mocked<ConfigService>;

  beforeEach(async () => {
    const mockNestConfigService = {
      get: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppConfigService,
        {
          provide: ConfigService,
          useValue: mockNestConfigService,
        },
      ],
    }).compile();

    service = module.get<AppConfigService>(AppConfigService);
    nestConfigService = module.get(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('应该被正确定义', () => {
    expect(service).toBeDefined();
  });

  describe('app', () => {
    it('应该返回应用配置', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          NODE_ENV: 'development',
          PORT: 3000,
          APP_NAME: 'test-app',
          APP_VERSION: '1.0.0',
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.app;

      // Assert
      expect(result).toEqual({
        nodeEnv: 'development',
        port: 3000,
        appName: 'test-app',
        appVersion: '1.0.0',
      });
    });

    it('应该使用默认值当配置不存在时', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        return defaultValue;
      });

      // Act
      const result = service.app;

      // Assert
      expect(result).toEqual({
        nodeEnv: 'development',
        port: 3000,
        appName: 'nest-authz-example',
        appVersion: '1.0.0',
      });
    });
  });

  describe('database', () => {
    it('应该返回数据库配置', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          DATABASE_TYPE: 'postgres',
          DATABASE_HOST: 'localhost',
          DATABASE_PORT: 5432,
          DATABASE_USERNAME: 'user',
          DATABASE_PASSWORD: 'password',
          DATABASE_NAME: 'testdb',
          DATABASE_SYNCHRONIZE: false,
          DATABASE_LOGGING: true,
          DATABASE_MAX_CONNECTIONS: 20,
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.database;

      // Assert
      expect(result).toEqual({
        type: 'postgres',
        host: 'localhost',
        port: 5432,
        username: 'user',
        password: 'password',
        database: 'testdb',
        synchronize: false,
        logging: true,
        maxConnections: 20,
      });
    });
  });

  describe('jwt', () => {
    it('应该返回 JWT 配置', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          JWT_SECRET: 'secret-key',
          JWT_EXPIRES_IN: '2h',
          JWT_REFRESH_SECRET: 'refresh-secret',
          JWT_REFRESH_EXPIRES_IN: '14d',
          JWT_ISSUER: 'test-issuer',
          JWT_AUDIENCE: 'test-audience',
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.jwt;

      // Assert
      expect(result).toEqual({
        secret: 'secret-key',
        expiresIn: '2h',
        refreshSecret: 'refresh-secret',
        refreshExpiresIn: '14d',
        issuer: 'test-issuer',
        audience: 'test-audience',
      });
    });
  });

  describe('casbin', () => {
    it('应该返回 Casbin 配置', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          CASBIN_MODEL_PATH: 'custom-model.conf',
          CASBIN_POLICY_PATH: 'custom-policy.csv',
          CASBIN_WATCH: true,
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.casbin;

      // Assert
      expect(result).toEqual({
        modelPath: 'custom-model.conf',
        policyPath: 'custom-policy.csv',
        watch: true,
      });
    });
  });

  describe('log', () => {
    it('应该返回日志配置', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          LOG_LEVEL: 'debug',
          LOG_FILE_ENABLED: true,
          LOG_FILE_PATH: 'logs/test.log',
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.log;

      // Assert
      expect(result).toEqual({
        level: 'debug',
        fileEnabled: true,
        filePath: 'logs/test.log',
      });
    });
  });

  describe('security', () => {
    it('应该返回安全配置', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          RATE_LIMIT_TTL: 120,
          RATE_LIMIT_MAX: 200,
          PASSWORD_MIN_LENGTH: 10,
          PASSWORD_REQUIRE_UPPERCASE: true,
          PASSWORD_REQUIRE_LOWERCASE: true,
          PASSWORD_REQUIRE_NUMBER: true,
          PASSWORD_REQUIRE_SPECIAL: true,
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.security;

      // Assert
      expect(result).toEqual({
        rateLimitTtl: 120,
        rateLimitMax: 200,
        passwordMinLength: 10,
        passwordRequireUppercase: true,
        passwordRequireLowercase: true,
        passwordRequireNumber: true,
        passwordRequireSpecial: true,
      });
    });
  });

  describe('cors', () => {
    it('应该返回 CORS 配置（单个源）', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          CORS_ORIGIN: 'http://localhost:3000',
          CORS_CREDENTIALS: true,
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.cors;

      // Assert
      expect(result).toEqual({
        origin: ['http://localhost:3000'],
        credentials: true,
      });
    });

    it('应该返回 CORS 配置（多个源）', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          CORS_ORIGIN: 'http://localhost:3000,http://localhost:3001',
          CORS_CREDENTIALS: true,
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.cors;

      // Assert
      expect(result).toEqual({
        origin: ['http://localhost:3000', 'http://localhost:3001'],
        credentials: true,
      });
    });

    it('应该返回通配符 CORS 配置', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          CORS_ORIGIN: '*',
          CORS_CREDENTIALS: false,
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = service.cors;

      // Assert
      expect(result).toEqual({
        origin: '*',
        credentials: false,
      });
    });
  });

  describe('all', () => {
    it('应该返回所有配置', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        return defaultValue;
      });

      // Act
      const result = service.all;

      // Assert
      expect(result).toHaveProperty('app');
      expect(result).toHaveProperty('database');
      expect(result).toHaveProperty('jwt');
      expect(result).toHaveProperty('casbin');
      expect(result).toHaveProperty('log');
      expect(result).toHaveProperty('security');
      expect(result).toHaveProperty('cors');
    });
  });

  describe('环境判断方法', () => {
    it('isDevelopment 应该正确判断开发环境', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        if (key === 'NODE_ENV') return 'development';
        return defaultValue;
      });

      // Act & Assert
      expect(service.isDevelopment()).toBe(true);
      expect(service.isProduction()).toBe(false);
      expect(service.isTest()).toBe(false);
    });

    it('isProduction 应该正确判断生产环境', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        if (key === 'NODE_ENV') return 'production';
        return defaultValue;
      });

      // Act & Assert
      expect(service.isDevelopment()).toBe(false);
      expect(service.isProduction()).toBe(true);
      expect(service.isTest()).toBe(false);
    });

    it('isTest 应该正确判断测试环境', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        if (key === 'NODE_ENV') return 'test';
        return defaultValue;
      });

      // Act & Assert
      expect(service.isDevelopment()).toBe(false);
      expect(service.isProduction()).toBe(false);
      expect(service.isTest()).toBe(true);
    });

    it('isStaging 应该正确判断预发布环境', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        if (key === 'NODE_ENV') return 'staging';
        return defaultValue;
      });

      // Act & Assert
      expect(service.isStaging()).toBe(true);
    });
  });

  describe('向后兼容的方法', () => {
    it('应该提供向后兼容的 getter 方法', () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          NODE_ENV: 'production',
          PORT: 8080,
          JWT_SECRET: 'secret',
          JWT_EXPIRES_IN: '1h',
          JWT_REFRESH_SECRET: 'refresh',
          JWT_REFRESH_EXPIRES_IN: '7d',
        };
        return config[key] ?? defaultValue;
      });

      // Act & Assert
      expect(service.nodeEnv).toBe('production');
      expect(service.port).toBe(8080);
      expect(service.jwtSecret).toBe('secret');
      expect(service.jwtExpiresIn).toBe('1h');
      expect(service.jwtRefreshSecret).toBe('refresh');
      expect(service.jwtRefreshExpiresIn).toBe('7d');
      expect(service.databaseConfig).toBeDefined();
      expect(service.logLevel).toBeDefined();
    });
  });

  describe('get', () => {
    it('应该直接获取配置值', () => {
      // Arrange
      nestConfigService.get.mockReturnValue('test-value');

      // Act
      const result = service.get('TEST_KEY');

      // Assert
      expect(result).toBe('test-value');
      expect(nestConfigService.get).toHaveBeenCalledWith('TEST_KEY', undefined);
    });

    it('应该支持默认值', () => {
      // Arrange
      nestConfigService.get.mockReturnValue('default-value');

      // Act
      const result = service.get('TEST_KEY', 'default-value');

      // Assert
      expect(result).toBe('default-value');
      expect(nestConfigService.get).toHaveBeenCalledWith(
        'TEST_KEY',
        'default-value',
      );
    });
  });

  describe('getAuthConfig', () => {
    it('应该返回认证配置', async () => {
      // Arrange
      nestConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
        const config: Record<string, any> = {
          CASBIN_MODEL_PATH: 'model.conf',
          CASBIN_POLICY_PATH: 'policy.csv',
        };
        return config[key] ?? defaultValue;
      });

      // Act
      const result = await service.getAuthConfig();

      // Assert
      expect(result).toEqual({
        model: 'model.conf',
        policy: 'policy.csv',
      });
    });
  });
});

