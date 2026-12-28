import { formatCode, loadAccessSecrets } from './auth/access-secrets';
import { buildApp } from './app';
import { loadConfig } from './config/config';
import { createContainer } from './container';
import { printAccessInfo } from './net/access-info';
import { currentAccessInfo } from './net/current-access';

async function main(): Promise<void> {
  const config = loadConfig();
  const secrets = loadAccessSecrets(config.dataDir, config.accessCodeOverride);
  const container = createContainer(config);
  const app = await buildApp(container, secrets);

  try {
    await app.listen({ host: config.host, port: config.port });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      console.error(
        `Port ${config.port} is already in use. Set PORT to another value or stop the other process.`,
      );
      process.exit(1);
    }
    throw error;
  }

  console.log('\nPocket DevOps is running');
  console.log(`  Organization : ${config.organization}`);
  console.log(`  Project      : ${config.defaultProject}`);
  printAccessInfo(currentAccessInfo(config, formatCode(secrets.accessCode)));

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} received, shutting down`);
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
