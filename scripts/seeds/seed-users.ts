import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { hash } from 'bcrypt';
import { UserRole } from 'src/common/enums/user-role.enum';
import { User } from 'src/modules/auth/entities';

type SeedUser = {
  email: string;
  displayName: string;
  role: UserRole;
};

const SEED_USERS: SeedUser[] = [
  {
    email: 'customer@example.com',
    displayName: 'Default Customer',
    role: UserRole.CUSTOMER,
  },
  {
    email: 'operator@example.com',
    displayName: 'Default Operator',
    role: UserRole.OPERATOR,
  },
  {
    email: 'admin@example.com',
    displayName: 'Default Admin',
    role: UserRole.ADMIN,
  },
];

const DEFAULT_SEED_PASSWORD = 'password';

async function seedUsers(): Promise<void> {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_DATABASE || 'event_booking',
    entities: ['src/**/*.entity.ts'],
    synchronize: false,
  });

  try {
    await dataSource.initialize();
    console.log('Connected to database');

    const userRepository = dataSource.getRepository(User);
    const passwordHash = await hash(DEFAULT_SEED_PASSWORD, 10);

    for (const seedUser of SEED_USERS) {
      const existingUser = await userRepository.findOne({
        where: { email: seedUser.email },
      });

      if (existingUser) {
        console.log(`✓ User already exists: ${seedUser.email}`);
        continue;
      }

      const user = userRepository.create({
        email: seedUser.email,
        displayName: seedUser.displayName,
        passwordHash,
        role: seedUser.role,
        isActive: true,
      });

      await userRepository.save(user);
      console.log(`✓ Created user: ${seedUser.email} (${seedUser.role})`);
    }

    console.log('Seed complete');
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  } finally {
    await dataSource.destroy();
  }
}

seedUsers();
