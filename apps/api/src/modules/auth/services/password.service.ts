import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Password hashing & verification using Argon2id (memory-hard, resistant to
 * GPU/ASIC attacks). Parameters follow current OWASP guidance and can be tuned
 * as hardware improves; existing hashes remain verifiable (params are encoded
 * in the hash string).
 */
@Injectable()
export class PasswordService {
  private readonly options: argon2.Options = {
    type: argon2.argon2id,
    memoryCost: 19_456, // 19 MiB
    timeCost: 2,
    parallelism: 1,
  };

  hash(plain: string): Promise<string> {
    return argon2.hash(plain, this.options);
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }

  /** True when a stored hash should be re-hashed with current parameters. */
  needsRehash(hash: string): boolean {
    return argon2.needsRehash(hash, this.options);
  }
}
