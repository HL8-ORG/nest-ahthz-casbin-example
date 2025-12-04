import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { Resources } from '../resources';

/**
 * AppController 单元测试套件
 *
 * 测试应用基础控制器的所有功能，包括：
 * - 根路由
 * - 资源元数据查询
 */
describe('AppController', () => {
  let controller: AppController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
    }).compile();

    controller = module.get<AppController>(AppController);
  });

  it('应该被正确定义', () => {
    expect(controller).toBeDefined();
  });

  describe('root', () => {
    it('应该返回 "Hello World!"', () => {
      // Act
      const result = controller.root();

      // Assert
      expect(result).toBe('Hello World!');
    });
  });

  describe('resources', () => {
    it('应该返回资源元数据', () => {
      // Act
      const result = controller.resources();

      // Assert
      expect(result).toEqual(Resources);
    });

    it('应该返回与 Resources 常量相同的引用', () => {
      // Act
      const result = controller.resources();

      // Assert
      expect(result).toBe(Resources);
    });
  });
});

