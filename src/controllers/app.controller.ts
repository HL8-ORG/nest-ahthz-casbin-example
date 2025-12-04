import { Controller, Get } from '@nestjs/common';

import { Resources } from '../resources';

/**
 * 应用基础控制器。
 *
 * 提供根路由与资源描述等基础接口。
 */
@Controller()
export class AppController {
  /**
   * 根路由，返回示例字符串。
   */
  @Get()
  root() {
    return 'Hello World!';
  }

  /**
   * 返回所有资源元数据，用于前端展示权限资源树等。
   */
  @Get('/resources')
  resources() {
    return Resources;
  }
}
