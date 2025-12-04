import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ConfigService } from './services/config.service';
import { ValidationPipe } from '@nestjs/common';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ValidationExceptionFilter } from './common/filters/validation-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import fastifyHelmet from '@fastify/helmet';

/**
 * 应用启动入口函数。
 *
 * - 创建 Nest 应用实例（使用 Fastify 平台）；
 * - 初始化 Swagger 文档；
 * - 启动 HTTP 服务监听配置的端口。
 */
async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );

  // 获取配置服务
  const configService = app.get(ConfigService);

  // 安全头配置（Fastify 使用 @fastify/helmet）
  await app.register(fastifyHelmet as any);

  // CORS配置
  app.enableCors({
    origin: configService.cors.origin,
    credentials: configService.cors.credentials,
  });

  // 注册全局异常过滤器
  app.useGlobalFilters(
    new ValidationExceptionFilter(), // 先处理验证错误
    new HttpExceptionFilter(), // 处理其他错误
  );

  // 注册全局拦截器
  app.useGlobalInterceptors(new TransformInterceptor());

  // 全局验证管道
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // 自动过滤未定义的属性
      forbidNonWhitelisted: true, // 禁止未定义的属性
      transform: true, // 自动类型转换
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger配置
  const options = new DocumentBuilder()
    .setTitle('nest-authz example')
    .setDescription('An nestjs-authz example demonstrating its usage')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth', // 这个名称用于在控制器中引用
    )
    .build();

  const document = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup('api', app, document);

  await app.listen(configService.port, '0.0.0.0');
}
bootstrap();
