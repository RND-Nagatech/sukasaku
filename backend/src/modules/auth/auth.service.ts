import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash } from 'crypto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  private hashRefreshToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private parseTtlMs(ttl: string): number {
    if (ttl.endsWith('m')) return Number(ttl.slice(0, -1)) * 60_000;
    if (ttl.endsWith('h')) return Number(ttl.slice(0, -1)) * 3_600_000;
    if (ttl.endsWith('d')) return Number(ttl.slice(0, -1)) * 86_400_000;
    return 15 * 60_000;
  }

  private async issueTokens(user: { _id: string; email: string }) {
    const accessTtl = this.config.get<string>('JWT_ACCESS_TTL', '15m');
    const refreshTtl = this.config.get<string>('JWT_REFRESH_TTL', '30d');
    const accessToken = await this.jwtService.signAsync(
      { sub: user._id.toString(), email: user.email },
      { secret: this.config.get<string>('JWT_ACCESS_SECRET', 'dev-access-secret'), expiresIn: accessTtl },
    );
    const refreshToken = await this.jwtService.signAsync(
      { sub: user._id.toString(), email: user.email, type: 'refresh' },
      { secret: this.config.get<string>('JWT_REFRESH_SECRET', 'dev-refresh-secret'), expiresIn: refreshTtl },
    );
    const refreshTokenHash = this.hashRefreshToken(refreshToken);
    const refreshExpiresAt = new Date(Date.now() + this.parseTtlMs(refreshTtl));
    return { accessToken, refreshToken, refreshTokenHash, refreshExpiresAt };
  }

  async issueAccessToken(user: { sub: string; email: string }) {
    const accessTtl = this.config.get<string>('JWT_ACCESS_TTL', '7d');
    return this.jwtService.signAsync(
      { sub: user.sub, email: user.email },
      { secret: this.config.get<string>('JWT_ACCESS_SECRET', 'dev-access-secret'), expiresIn: accessTtl },
    );
  }

  async register(dto: RegisterDto) {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) throw new BadRequestException('Email already registered');
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const user = await this.usersService.create({ email: dto.email, fullName: dto.fullName, passwordHash });
    const tokens = await this.issueTokens({ _id: user._id.toString(), email: user.email });
    await this.usersService.pushRefreshToken(user._id.toString(), tokens.refreshTokenHash, tokens.refreshExpiresAt);
    return { user: this.sanitizeUser(user), ...tokens };
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.issueTokens({ _id: user._id.toString(), email: user.email });
    await this.usersService.pushRefreshToken(user._id.toString(), tokens.refreshTokenHash, tokens.refreshExpiresAt);
    return { user: this.sanitizeUser(user), ...tokens };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) throw new UnauthorizedException('Refresh token missing');
    let payload: { sub: string; email: string; type?: string };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET', 'dev-refresh-secret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.type !== 'refresh') throw new UnauthorizedException('Invalid token type');

    const oldHash = this.hashRefreshToken(refreshToken);
    const exists = await this.usersService.hasRefreshToken(payload.sub, oldHash);
    if (!exists) throw new UnauthorizedException('Refresh token revoked');

    const tokens = await this.issueTokens({ _id: payload.sub, email: payload.email });
    await this.usersService.replaceRefreshToken(payload.sub, oldHash, tokens.refreshTokenHash, tokens.refreshExpiresAt);
    const user = await this.usersService.findById(payload.sub);
    return { user: this.sanitizeUser(user), ...tokens };
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.usersService.revokeRefreshToken(userId, this.hashRefreshToken(refreshToken));
    }
    return { success: true };
  }

  async me(userId: string) {
    const user = await this.usersService.findById(userId);
    return this.sanitizeUser(user);
  }

  private sanitizeUser(user: any) {
    return {
      id: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      settings: user.settings,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
