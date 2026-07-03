import { type AuthTokens, type LoginResponse, OtpPurpose, UserRole } from '@gep/types';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { type User } from '@prisma/client';

import { AppConfigService } from '@/config/app-config.service';
import { MailService } from '@/modules/mail/mail.service';
import { toPublicUser } from '@/modules/users/user.mapper';
import { UsersService } from '@/modules/users/users.service';

import {
  type LoginDto,
  type RegisterDto,
  type RequestOtpDto,
  type ResetPasswordDto,
  type VerifyOtpDto,
} from './dto/auth.dto';
import { OtpService } from './services/otp.service';
import { PasswordService } from './services/password.service';
import { TokenService } from './services/token.service';

interface RequestContext {
  userAgent?: string;
  ipAddress?: string;
}

/**
 * Orchestrates authentication: registration, password & passwordless login,
 * refresh-token rotation, logout, email verification, and password reset.
 * Delegates hashing, tokens, and OTP to dedicated services.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly otp: OtpService,
    private readonly mail: MailService,
    private readonly config: AppConfigService,
  ) {}

  /** Create a PENDING account and dispatch an email-verification code. */
  async register(dto: RegisterDto): Promise<{ user: LoginResponse['user']; message: string }> {
    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await this.passwords.hash(dto.password);
    const user = await this.users.create({
      email: dto.email,
      firstName: dto.firstName,
      lastName: dto.lastName,
      passwordHash,
      roles: [UserRole.STUDENT],
    });

    await this.dispatchOtp(user, OtpPurpose.EMAIL_VERIFICATION);

    return {
      user: toPublicUser(user),
      message: 'Account created. Check your email for a verification code.',
    };
  }

  /** Password login. Requires a verified, active account. */
  async login(dto: LoginDto, ctx: RequestContext): Promise<LoginResponse> {
    const user = await this.users.findByEmail(dto.email);
    // Uniform failure to avoid revealing whether the email exists.
    if (!user?.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await this.passwords.verify(user.passwordHash, dto.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    if (user.status !== 'ACTIVE') {
      await this.dispatchOtp(user, OtpPurpose.EMAIL_VERIFICATION);
      throw new ForbiddenException('Email not verified. A new verification code was sent.');
    }

    return this.completeLogin(user, ctx);
  }

  /** Rotate a refresh token, returning a fresh pair and the current user. */
  async refresh(refreshToken: string, ctx: RequestContext): Promise<LoginResponse> {
    const { tokens, userId } = await this.tokens.rotate(refreshToken, ctx);
    const user = await this.users.getByIdOrThrow(userId);
    return { user: toPublicUser(user), tokens };
  }

  /** Revoke the session bound to the presented access token. */
  async logout(sessionId: string): Promise<void> {
    await this.tokens.revokeSession(sessionId);
  }

  /**
   * Issue an OTP for a purpose. Always resolves successfully to avoid account
   * enumeration; a code is only actually sent when the account exists.
   */
  async requestOtp(dto: RequestOtpDto): Promise<{ message: string }> {
    const user = await this.users.findByEmail(dto.email);
    if (user) {
      await this.dispatchOtp(user, dto.purpose);
    } else {
      this.logger.debug(`OTP requested for unknown email (${dto.purpose})`);
    }
    return { message: 'If an account exists, a code has been sent.' };
  }

  /**
   * Verify an OTP. For EMAIL_VERIFICATION and LOGIN this yields a session
   * (tokens); other purposes return an acknowledgement.
   */
  async verifyOtp(
    dto: VerifyOtpDto,
    ctx: RequestContext,
  ): Promise<LoginResponse | { verified: true }> {
    const user = await this.users.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid code');

    const result = await this.otp.verify(user.id, dto.purpose, dto.code);
    if (!result.ok) throw new UnauthorizedException('Invalid or expired code');

    switch (dto.purpose) {
      case OtpPurpose.EMAIL_VERIFICATION: {
        const activated = await this.users.markEmailVerified(user.id);
        return this.completeLogin(activated, ctx);
      }
      case OtpPurpose.LOGIN: {
        if (user.status !== 'ACTIVE') {
          throw new ForbiddenException('Account is not active');
        }
        return this.completeLogin(user, ctx);
      }
      default:
        return { verified: true };
    }
  }

  /** Complete a password reset using a PASSWORD_RESET OTP. */
  async resetPassword(dto: ResetPasswordDto, ctx: RequestContext): Promise<LoginResponse> {
    const user = await this.users.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid code');

    const result = await this.otp.verify(user.id, OtpPurpose.PASSWORD_RESET, dto.code);
    if (!result.ok) throw new UnauthorizedException('Invalid or expired code');

    const passwordHash = await this.passwords.hash(dto.newPassword);
    await this.users.update(user.id, { passwordHash });
    // Invalidate every existing session after a credential change.
    await this.tokens.revokeAllForUser(user.id);

    const refreshed = await this.users.getByIdOrThrow(user.id);
    return this.completeLogin(refreshed, ctx);
  }

  private async completeLogin(user: User, ctx: RequestContext): Promise<LoginResponse> {
    const tokens: AuthTokens = await this.tokens.issueTokens(user, ctx);
    await this.users.recordLogin(user.id);
    return { user: toPublicUser(user), tokens };
  }

  private async dispatchOtp(user: User, purpose: OtpPurpose): Promise<void> {
    const code = await this.otp.issue(user.id, purpose);
    const subjects: Record<OtpPurpose, string> = {
      [OtpPurpose.EMAIL_VERIFICATION]: 'Verify your email',
      [OtpPurpose.LOGIN]: 'Your login code',
      [OtpPurpose.PASSWORD_RESET]: 'Reset your password',
      [OtpPurpose.MFA]: 'Your security code',
    };
    await this.mail.enqueue({
      to: user.email,
      subject: subjects[purpose],
      template: 'otp',
      context: { code, ttlMinutes: Math.round(this.config.auth.otp.ttlSeconds / 60) },
    });
  }
}
