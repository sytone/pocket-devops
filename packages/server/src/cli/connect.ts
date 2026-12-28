import { formatCode, loadAccessSecrets } from '../auth/access-secrets';
import { loadConfig } from '../config/config';
import { currentAccessInfo } from '../net/current-access';
import { printAccessInfo } from '../net/access-info';

/** Is a Pocket DevOps server answering on this port right now? */
async function isRunning(port: number): Promise<boolean> {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/session`, {
      signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Prints how to reach the app and the sign-in code, without starting anything. */
async function main(): Promise<void> {
  const config = loadConfig();
  const secrets = loadAccessSecrets(config.dataDir, config.accessCodeOverride);
  const running = await isRunning(config.port);

  console.log(
    `\nPocket DevOps is ${running ? 'running' : 'NOT running (start it with scripts\\start.ps1)'}`,
  );
  printAccessInfo(currentAccessInfo(config, formatCode(secrets.accessCode)));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
