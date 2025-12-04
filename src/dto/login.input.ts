import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';

/**
 * 登录请求体 DTO。
 *
 * 用于描述用户登录时提交的用户名与密码。
 */
export class LoginInput {
  @ApiProperty({
    minLength: 1,
    example: 'alice',
    description: '用户名',
  })
  @IsString({ message: '用户名必须是字符串' })
  @IsNotEmpty({ message: '用户名不能为空' })
  @MinLength(1, { message: '用户名长度至少为1个字符' })
  username!: string;

  @ApiProperty({
    minLength: 6,
    maxLength: 100,
    example: 'password',
    description: '密码',
  })
  @IsString({ message: '密码必须是字符串' })
  @IsNotEmpty({ message: '密码不能为空' })
  @MinLength(6, { message: '密码长度至少为6个字符' })
  @MaxLength(100, { message: '密码长度不能超过100个字符' })
  password!: string;
}
