import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '../../../common/decorators/public.decorator';
import { AuthLoginRequestDto } from '../dto/auth-login-request.dto';
import { AuthLoginResponseDto } from '../dto/auth-login-response.dto';
import { AuthService } from '../services/auth.service';
import { ApiStandardErrors } from '../../../common/swagger/helpers';

@ApiTags('Auth')
@Controller({
  path: 'auth',
  version: '1',
})
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiBody({ type: AuthLoginRequestDto })
  @ApiOkResponse({ type: AuthLoginResponseDto })
  @ApiStandardErrors()
  login(@Body() dto: AuthLoginRequestDto): Promise<AuthLoginResponseDto> {
    return this.authService.login(dto);
  }
}
