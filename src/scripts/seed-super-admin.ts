import mongoose from 'mongoose';
import { connectDatabase } from '../config/database';
import { seedSuperAdmin } from '../utils/seedSuperAdmin';

const run = async (): Promise<void> => {
  await connectDatabase();
  await seedSuperAdmin();
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error('Failed to seed SUPER_ADMIN:', error);
  process.exit(1);
});
