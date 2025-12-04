import { ApiProperty } from '@nestjs/swagger';

/**
 * 为用户分配角色的请求体 DTO。
 */
export class AssignUserRoleInput {
  @ApiProperty()
  roleName: string;
}
