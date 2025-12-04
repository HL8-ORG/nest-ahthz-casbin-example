import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

/**
 * 密码加密和验证服务
 */
@Injectable()
export class PasswordService {
  private readonly saltRounds = 10;

  /**
   * 对明文密码进行哈希加密
   *
   * @param plainPassword - 明文密码
   * @returns 哈希后的密码
   */
  async hashPassword(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, this.saltRounds);
  }

  /**
   * 验证密码是否匹配
   *
   * @param plainPassword - 明文密码
   * @param hashedPassword - 哈希后的密码
   * @returns 是否匹配
   */
  async comparePassword(
    plainPassword: string,
    hashedPassword: string,
  ): Promise<boolean> {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  /**
   * 验证密码强度
   *
   * @param password - 待验证的密码
   * @returns 验证结果和错误信息
   */
  validatePasswordStrength(password: string): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (password.length < 8) {
      errors.push('密码长度至少8位');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('密码必须包含至少一个大写字母');
    }

    if (!/[a-z]/.test(password)) {
      errors.push('密码必须包含至少一个小写字母');
    }

    if (!/[0-9]/.test(password)) {
      errors.push('密码必须包含至少一个数字');
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('密码必须包含至少一个特殊字符');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

