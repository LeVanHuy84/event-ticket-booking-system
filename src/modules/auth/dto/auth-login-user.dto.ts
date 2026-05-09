import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../../common/enums/user-role.enum';

export class AuthLoginUserDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'operator@example.com' })
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.OPERATOR })
  role: UserRole;
}
