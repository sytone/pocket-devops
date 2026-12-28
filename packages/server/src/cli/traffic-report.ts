import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from '../config/config';
import { analyzeTraffic, formatReport } from '../traffic/analysis';
import { TRAFFIC_DIR, trafficFiles } from '../traffic/file-traffic-log';

/**
 * `npm run traffic [-- --top 50] [-- --json]`: summarises the sanitized traffic history in
 * <DATA_DIR>/traffic. Reads nothing else (not server.log) and makes no network calls.
 */
function main(): void {
  const args = process.argv.slice(2);
  const topIndex = args.indexOf('--top');
  const top = topIndex >= 0 ? Math.max(1, Number(args[topIndex + 1]) || 20) : 20;
  const config = loadConfig();
  const dir = join(config.dataDir, TRAFFIC_DIR);

  const report = analyzeTraffic(readLines(trafficFiles(dir, config.trafficLog.files)));
  const recording = config.trafficLog.enabled;
  if (args.includes('--json')) {
    console.log(JSON.stringify({ recording, ...report }, null, 2));
    return;
  }
  if (!recording) console.log('Traffic recording is off (TRAFFIC_LOG=off).\n');
  console.log(formatReport(report, top));
}

/** Yields every line of the history files, oldest file first, one file in memory at a time. */
function* readLines(files: string[]): Generator<string> {
  for (const file of files) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) yield line;
  }
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
