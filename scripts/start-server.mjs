// Give the background server its own handles so it cannot keep the caller's capture open.
import { spawn } from 'node:child_process';
import { closeSync, openSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { root } from './settings.mjs';

const pidFile = process.argv[2];
const stdout = openSync(join(dirname(pidFile), 'server.log'), 'w');
const stderr = openSync(join(dirname(pidFile), 'server.err.log'), 'w');
try {
  const server = spawn(process.execPath, [join(root, 'packages', 'server', 'dist', 'index.js')], {
    cwd: root,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', stdout, stderr],
  });
  server.once('spawn', () => {
    try {
      writeFileSync(pidFile, `${server.pid}\n`);
    } catch (error) {
      server.kill();
      throw error;
    }
    server.unref();
  });
} finally {
  closeSync(stdout);
  closeSync(stderr);
}
