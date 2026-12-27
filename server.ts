import { createServer } from 'node:http';
import { createApp } from './src/app';
import { connectDatabase } from './src/config/database';
import { env } from './src/config/env';
import { registerCollaborationSocket } from './src/sockets/collaboration.socket';
import { seedSuperAdmin } from './src/utils/seedSuperAdmin';

const startServer = async (): Promise<void> => {
  await connectDatabase();
  await seedSuperAdmin();

  const app = createApp();

  const httpServer = createServer(app);
  registerCollaborationSocket(httpServer);

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    console.info(`Server is running on http://localhost:${env.PORT}`);
  });
};

startServer().catch((error) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
