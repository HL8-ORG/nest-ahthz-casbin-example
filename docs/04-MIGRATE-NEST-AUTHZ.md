# nest-authz 内部化迁移指南

## 概述

将 `nest-authz` 从 npm 包迁移到项目内部的 `src/nest-authz` 目录，作为内部能力维护。

## 迁移步骤

### 1. 确认源码已迁移

确保 `src/nest-authz` 目录包含完整的 nest-authz 源码：
- `authz.module.ts`
- `authz.guard.ts`
- `authz.constants.ts`
- `services/` 目录
- `decorators/` 目录
- `interfaces/` 目录
- `types.ts`
- `index.ts` (导出文件)

### 2. 更新导入路径

将所有 `from 'nest-authz'` 替换为 `from './nest-authz'` 或使用路径别名。

### 3. 更新 package.json

从 `dependencies` 中移除 `nest-authz`。

### 4. 验证构建和运行

确保项目可以正常编译和运行。

## 优势

1. **完全控制**: 可以根据业务需求修改源码
2. **定制化**: 可以添加项目特定的功能
3. **调试方便**: 可以直接调试源码
4. **版本锁定**: 不受外部包更新影响

## 注意事项

1. **维护成本**: 需要自行维护和更新
2. **兼容性**: 需要确保与 NestJS 版本兼容
3. **测试**: 需要确保所有功能正常工作
4. **文档**: 需要记录自定义修改

