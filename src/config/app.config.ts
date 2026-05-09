import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  jwtSecret: process.env.JWT_SECRET || 'default-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  bookingReservationTimeoutMinutes: parseInt(
    process.env.BOOKING_RESERVATION_TIMEOUT_MINUTES || '15',
    10,
  ),
}));
