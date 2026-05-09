import { UserRole } from '../../../common/enums/user-role.enum';

export interface AuthenticatedUser {
  id: number;
  email: string;
  displayName: string;
  role: UserRole;
}
