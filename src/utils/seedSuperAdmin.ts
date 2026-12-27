import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { User } from '../models';

export const seedSuperAdmin = async (): Promise<void> => {
  const existing = await User.exists({ role: 'SUPER_ADMIN' });
  if (existing) {
    return;
  }

  const username = env.SUPER_ADMIN_USERNAME.trim().toLowerCase();
  const existingUsername = await User.findOne({ username });
  if (existingUsername) {
    existingUsername.role = 'SUPER_ADMIN';
    existingUsername.isActive = true;
    await existingUsername.save();
    console.info(`Promoted existing user "${username}" to SUPER_ADMIN`);
    return;
  }

  const passwordHash = await bcrypt.hash(env.SUPER_ADMIN_PASSWORD, 12);
  await User.create({
    username,
    name: env.SUPER_ADMIN_NAME,
    passwordHash,
    role: 'SUPER_ADMIN',
    isActive: true,
  });

  console.info(`Seeded SUPER_ADMIN user "${username}"`);
};
