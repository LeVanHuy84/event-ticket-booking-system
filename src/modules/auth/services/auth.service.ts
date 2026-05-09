import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare } from 'bcrypt';
import { Repository } from 'typeorm';

import { User } from '../entities/user.entity';
import { AuthLoginRequestDto } from '../dto/auth-login-request.dto';
import { AuthLoginResponseDto } from '../dto/auth-login-response.dto';
import { AuthLoginUserDto } from '../dto/auth-login-user.dto';
import { AuthenticatedUser } from '../interfaces/authenticated-user.interface';
import { JwtStrategy } from '../strategies/jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtStrategy: JwtStrategy,
  ) {}

  async login(dto: AuthLoginRequestDto): Promise<AuthLoginResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userRepository.findOne({
      where: { email, isActive: true },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = await this.jwtStrategy.signAccessToken(user);

    return {
      accessToken,
      user: this.toLoginUser(user),
    };
  }

  async getAuthenticatedUserById(id: number): Promise<AuthenticatedUser> {
    const user = await this.userRepository.findOne({ where: { id } });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    return this.toAuthenticatedUser(user);
  }

  private toAuthenticatedUser(user: User): AuthenticatedUser {
    return this.jwtStrategy.toAuthenticatedUser(user);
  }

  private toLoginUser(user: User): AuthLoginUserDto {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
    };
  }
}
