import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { User } from '../entities/user.entity';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';
import { JwtAccessTokenPayload } from '../interfaces/jwt-access-token-payload.interface';

@Injectable()
export class JwtStrategy {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  extractBearerToken(authorizationHeader?: string): string | null {
    if (!authorizationHeader) {
      return null;
    }

    const [scheme, token] = authorizationHeader.split(' ');
    if (!scheme || !token || scheme.toLowerCase() !== 'bearer') {
      return null;
    }

    return token;
  }

  async signAccessToken(
    user: Pick<User, 'id' | 'email' | 'displayName' | 'role'>,
  ): Promise<string> {
    const payload: JwtAccessTokenPayload = {
      sub: String(user.id),
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    };

    return this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('JWT_SECRET') as string,
      expiresIn: (this.configService.get<string>('JWT_EXPIRES_IN') ??
        '1h') as any,
    });
  }

  async verifyAccessToken(token: string): Promise<JwtAccessTokenPayload> {
    try {
      return await this.jwtService.verifyAsync<JwtAccessTokenPayload>(token, {
        secret: this.configService.get<string>('JWT_SECRET') as string,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  toAuthenticatedUser(user: User): AuthenticatedUser {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    };
  }
}
