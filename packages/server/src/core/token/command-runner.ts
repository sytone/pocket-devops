import { spawn } from 'node:child_process';

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  /** Set when the process could not be started at all (e.g. ENOENT). */
  spawnError?: string;
}

export interface CommandRunner {
  run(
    command: string,
    args: readonly string[],
    options?: { timeoutMs?: number },
  ): Promise<CommandResult>;
}

const SAFE_TOKEN = /^[\w.:\-/=@\\ ()]+$/;
const quote = (token: string): string => (token.includes(' ') ? `"${token}"` : token);

/**
 * Runs a command through the platform shell (needed on Windows where `az` is `az.cmd`).
 * Because a shell is involved, the command and every argument must be plain tokens; they come
 * from constants in this codebase, never from user input.
 */
export class ProcessCommandRunner implements CommandRunner {
  run(
    command: string,
    args: readonly string[],
    { timeoutMs = 60_000 }: { timeoutMs?: number } = {},
  ): Promise<CommandResult> {
    const parts = [command, ...args];
    const unsafe = parts.find((part) => !SAFE_TOKEN.test(part));
    if (unsafe !== undefined) {
      return Promise.reject(new Error(`Refusing to run command with unsafe token: ${unsafe}`));
    }

    return new Promise((resolve) => {
      const child = spawn(parts.map(quote).join(' '), {
        shell: true,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      let settled = false;
      const finish = (result: CommandResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(result);
      };

      const timer = setTimeout(() => {
        child.kill();
        finish({ stdout, stderr: `${stderr}\nTimed out after ${timeoutMs}ms`, exitCode: null });
      }, timeoutMs);

      child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString('utf8')));
      child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString('utf8')));
      child.on('error', (error) =>
        finish({ stdout, stderr, exitCode: null, spawnError: error.message }),
      );
      child.on('close', (exitCode) => finish({ stdout, stderr, exitCode }));
    });
  }
}
