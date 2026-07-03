import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes a password to an argon2id string', async () => {
    const hash = await service.hash('Secret123!');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain('Secret123!');
  });

  it('verifies a correct password', async () => {
    const hash = await service.hash('Secret123!');
    await expect(service.verify(hash, 'Secret123!')).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await service.hash('Secret123!');
    await expect(service.verify(hash, 'wrong-password')).resolves.toBe(false);
  });

  it('returns false for a malformed hash instead of throwing', async () => {
    await expect(service.verify('not-a-hash', 'whatever')).resolves.toBe(false);
  });
});
