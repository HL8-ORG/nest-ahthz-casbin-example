import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  MinLength,
  Matches,
  IsNotEmpty,
} from 'class-validator';

/**
 * 注册请求体 DTO。
 *
 * 用于描述用户注册时提交的用户名与密码。
 */
export class RegisterInput {
  @ApiProperty({
    minLength: 3,
    maxLength: 20,
    example: 'alice',
    description: '用户名，3-20个字符',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  username: string;

  @ApiProperty({
    minLength: 8,
    example: 'Password123!',
    description: '密码，至少8位，包含大小写字母、数字和特殊字符',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/,
    {
      message:
        '密码必须包含至少一个大写字母、一个小写字母、一个数字和一个特殊字符',
    },
  )
  password: string;
}
