import { UserRole } from '../../../common/enums/user-role.enum';

export interface JwtAccessTokenPayload {
  sub: string;
  email: string;
  displayName: string;
  role: UserRole;
}
