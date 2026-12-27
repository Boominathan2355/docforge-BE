import mongoose from 'mongoose';
import { env } from './env';
import { User } from '../models/User';

export const connectDatabase = async (): Promise<void> => {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB_NAME,
  });
  await User.syncIndexes().catch((err) => {
    console.warn('User.syncIndexes warning:', err);
  });
  console.info(`MongoDB connected (${env.MONGODB_DB_NAME})`);
};
