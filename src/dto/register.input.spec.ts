import { validate } from 'class-validator';
import { RegisterInput } from './register.input';

describe('RegisterInput', () => {
  it('should pass validation with valid data', async () => {
    const input = new RegisterInput();
    input.username = 'testuser';
    input.password = 'Password123!';

    const errors = await validate(input);
    expect(errors.length).toBe(0);
  });

  it('should fail validation with short username', async () => {
    const input = new RegisterInput();
    input.username = 'ab';
    input.password = 'Password123!';

    const errors = await validate(input);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail validation with weak password', async () => {
    const input = new RegisterInput();
    input.username = 'testuser';
    input.password = 'weak';

    const errors = await validate(input);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail validation with missing fields', async () => {
    const input = new RegisterInput();

    const errors = await validate(input);
    expect(errors.length).toBeGreaterThan(0);
  });
});

