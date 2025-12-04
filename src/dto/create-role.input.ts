import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 创建角色的请求体 DTO。
 *
 * 用于描述角色名称及可选描述信息。
 */
export class CreateRoleInput {
  @ApiProperty()
  name: string;
  @ApiPropertyOptional()
  description: string;
}
