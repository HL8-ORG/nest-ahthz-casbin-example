import { Test, TestingModule } from '@nestjs/testing';
import { PasswordService } from './password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PasswordService],
    }).compile();

    service = module.get<PasswordService>(PasswordService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should hash password', async () => {
    const password = 'TestPassword123!';
    const hash = await service.hashPassword(password);
    expect(hash).toBeDefined();
    expect(hash).not.toBe(password);
    expect(hash.length).toBeGreaterThan(50);
  });

  it('should verify correct password', async () => {
    const password = 'TestPassword123!';
    const hash = await service.hashPassword(password);
    const isValid = await service.comparePassword(password, hash);
    expect(isValid).toBe(true);
  });

  it('should reject incorrect password', async () => {
    const password = 'TestPassword123!';
    const wrongPassword = 'WrongPassword123!';
    const hash = await service.hashPassword(password);
    const isValid = await service.comparePassword(wrongPassword, hash);
    expect(isValid).toBe(false);
  });

  it('should validate password strength', () => {
    const weakPassword = 'weak';
    const strongPassword = 'StrongPassword123!';

    const weakResult = service.validatePasswordStrength(weakPassword);
    expect(weakResult.valid).toBe(false);
    expect(weakResult.errors.length).toBeGreaterThan(0);

    const strongResult = service.validatePasswordStrength(strongPassword);
    expect(strongResult.valid).toBe(true);
    expect(strongResult.errors.length).toBe(0);
  });

  it('应该检测缺少小写字母的密码', () => {
    // Arrange
    const passwordWithoutLowercase = 'PASSWORD123!';

    // Act
    const result = service.validatePasswordStrength(passwordWithoutLowercase);

    // Assert
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('密码必须包含至少一个小写字母');
  });

  it('应该检测所有密码强度问题', () => {
    // Arrange
    const veryWeakPassword = 'a'; // 只有小写字母

    // Act
    const result = service.validatePasswordStrength(veryWeakPassword);

    // Assert
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(4); // 至少缺少长度、大写、数字、特殊字符
    expect(result.errors).toContain('密码长度至少8位');
    expect(result.errors).toContain('密码必须包含至少一个大写字母');
    expect(result.errors).toContain('密码必须包含至少一个数字');
    expect(result.errors).toContain('密码必须包含至少一个特殊字符');
  });

  it('应该验证包含所有要求的强密码', () => {
    // Arrange
    const strongPasswords = [
      'StrongPass123!',
      'MyP@ssw0rd',
      'Test1234#',
      'Complex!Pass1',
    ];

    // Act & Assert
    strongPasswords.forEach((password) => {
      const result = service.validatePasswordStrength(password);
      expect(result.valid).toBe(true);
      expect(result.errors.length).toBe(0);
    });
  });
});

