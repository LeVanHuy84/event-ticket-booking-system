import { registerAs } from '@nestjs/config';

export default registerAs('queue', () => ({
  name: process.env.QUEUE_NAME || 'booking-queue',
  removeOnComplete: parseInt(process.env.QUEUE_REMOVE_ON_COMPLETE || '100', 10),
  removeOnFail: parseInt(process.env.QUEUE_REMOVE_ON_FAIL || '50', 10),
  expirationJobAttempts: parseInt(
    process.env.QUEUE_EXPIRATION_JOB_ATTEMPTS || '3',
    10,
  ),
  expirationJobBackoffDelayMs: parseInt(
    process.env.QUEUE_EXPIRATION_JOB_BACKOFF_DELAY_MS || '5000',
    10,
  ),
}));
