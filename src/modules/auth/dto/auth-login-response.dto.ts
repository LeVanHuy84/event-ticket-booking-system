import { ApiProperty } from '@nestjs/swagger';
import { AuthLoginUserDto } from './auth-login-user.dto';

export class AuthLoginResponseDto {
  @ApiProperty({ example: 'jwt-token' })
  accessToken: string;

  @ApiProperty({ type: () => AuthLoginUserDto })
  user: AuthLoginUserDto;
}
