import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../config/config';
import { createTrafficRecorder } from '../container';
import { analyzeTraffic } from './analysis';
import { FileTrafficLog, TRAFFIC_DIR, TRAFFIC_FILE, type TrafficRecord } from './file-traffic-log';
import { noTraffic, type TrafficObservation } from './traffic-recorder';

const dirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'pocket-traffic-'));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const URL_ =
  'https://dev.azure.com/secret-org/Secret%20Project/_apis/wit/workitems/item-qxz?ids=7&api-version=7.1';
const answer = (over: Partial<TrafficObservation> = {}): TrafficObservation => ({
  outcome: 'network',
  kind: 'json',
  accept: 'application/json',
  method: 'GET',
  url: URL_,
  status: 200,
  result: '{"title":"Confidential title"}',
  ...over,
});

const readRecords = (dataDir: string): TrafficRecord[] =>
  readFileSync(join(dataDir, TRAFFIC_DIR, TRAFFIC_FILE), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as TrafficRecord);

describe('FileTrafficLog', () => {
  it('writes only categories and opaque fingerprints: no URL, name, id, body or result', async () => {
    const dataDir = tempDir();
    const log = new FileTrafficLog(dataDir, { maxBytes: 1 << 20 });
    log.record(answer({ method: 'POST', body: { query: 'SELECT secret-wiql' } }));
    await log.close();
    const text = readFileSync(join(dataDir, TRAFFIC_DIR, TRAFFIC_FILE), 'utf8');
    for (const secret of [
      'secret-org',
      'Secret',
      'item-qxz',
      'ids=7',
      'Confidential',
      'wiql',
      'api-version',
    ])
      expect(text).not.toContain(secret);
    const [record] = readRecords(dataDir);
    expect(record).toMatchObject({
      v: 1,
      o: 'net',
      k: 'json',
      c: 'ado:wit/workitems',
      s: 200,
      b: 30,
    });
    expect(record!.rq).toMatch(/^[0-9a-f]{16}$/);
    const allowed = ['v', 't', 'o', 'k', 'c', 'rq', 'rs', 's', 'b', 'ms', 'a'];
    expect(Object.keys(record!).filter((key) => !allowed.includes(key))).toEqual([]);
    expect(record!.rs).toMatch(/^[0-9a-f]{16}$/);
  });

  it('keeps fingerprints stable across restarts and distinct across variants', async () => {
    const dataDir = tempDir();
    const first = new FileTrafficLog(dataDir, { maxBytes: 1 << 20 });
    first.record(answer());
    await first.close();
    const second = new FileTrafficLog(dataDir, { maxBytes: 1 << 20 });
    second.record(answer());
    second.record(answer({ url: URL_.replace('ids=7', 'ids=8') }));
    second.record(answer({ method: 'POST', body: { query: 'a' } }));
    second.record(answer({ method: 'POST', body: { query: 'b' } }));
    second.record(answer({ kind: 'text', accept: 'text/plain' }));
    second.record(answer({ result: '{"title":"changed"}' }));
    await second.close();
    const records = readRecords(dataDir);
    expect(records[1]!.rq).toBe(records[0]!.rq);
    expect(records[1]!.rs).toBe(records[0]!.rs);
    expect(new Set(records.slice(1, 6).map((r) => r.rq)).size).toBe(5);
    expect(records[6]!.rq).toBe(records[0]!.rq);
    expect(records[6]!.rs).not.toBe(records[0]!.rs);
  });

  it('marks streamed answers as unmeasured and failures as errors', async () => {
    const dataDir = tempDir();
    const log = new FileTrafficLog(dataDir, { maxBytes: 1 << 20 });
    log.record(answer({ kind: 'raw', result: undefined, bytes: 9 }));
    log.record({ ...answer({ result: undefined }), outcome: 'error', status: 503 });
    await log.close();
    const [raw, failed] = readRecords(dataDir);
    expect(raw).toMatchObject({ o: 'net', k: 'raw', b: 9 });
    expect(raw!.rs).toBeUndefined();
    expect(failed).toMatchObject({ o: 'err', s: 503 });
  });

  it('stays within its byte budget by rotating through a fixed number of files', async () => {
    const dataDir = tempDir();
    const log = new FileTrafficLog(dataDir, { maxBytes: 40_000, files: 4 });
    for (let i = 0; i < 2000; i++) {
      log.record(answer({ url: `${URL_}&n=${i}` }));
      if (i % 50 === 0) await log.flush();
    }
    await log.close();
    const files = readdirSync(join(dataDir, TRAFFIC_DIR)).filter((f) => f.endsWith('.jsonl'));
    expect(files.length).toBeLessThanOrEqual(4);
    const total = files.reduce((sum, f) => sum + statSync(join(dataDir, TRAFFIC_DIR, f)).size, 0);
    expect(total).toBeLessThanOrEqual(40_000 + 20_000);
  });

  it('reports a write failure once, drops lines and never throws', async () => {
    const dataDir = tempDir();
    const onError = vi.fn();
    const log = new FileTrafficLog(dataDir, { maxBytes: 1 << 20, onError });
    mkdirSync(join(dataDir, TRAFFIC_DIR, TRAFFIC_FILE)); // appending to a directory fails
    log.record(answer());
    await log.flush();
    log.record(answer());
    await log.close();
    expect(onError).toHaveBeenCalledOnce();
    expect(log.dropped).toBe(2);
  });
});

describe('createTrafficRecorder', () => {
  const config = (dataDir: string, traffic = 'on') =>
    loadConfig({
      ADO_ORG: 'contoso',
      ADO_PROJECT: 'Web',
      DATA_DIR: dataDir,
      TRAFFIC_LOG: traffic,
    } as unknown as NodeJS.ProcessEnv);

  it('starts without history, saying why, when the data directory is unusable', () => {
    const blocker = join(tempDir(), 'not-a-dir');
    writeFileSync(blocker, 'x');
    const warn = vi.fn();
    expect(createTrafficRecorder(config(blocker), warn)).toBe(noTraffic);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/Traffic history is disabled/));
  });

  it('records nothing when switched off', () => {
    const dataDir = tempDir();
    expect(createTrafficRecorder(config(dataDir, 'off'), vi.fn())).toBe(noTraffic);
    expect(readdirSync(dataDir)).toEqual([]);
  });

  it('round-trips through the analysis', async () => {
    const dataDir = tempDir();
    const log = createTrafficRecorder(config(dataDir), vi.fn());
    log.record(answer());
    log.record(answer());
    await log.close();
    const report = analyzeTraffic(
      readFileSync(join(dataDir, TRAFFIC_DIR, TRAFFIC_FILE), 'utf8').split('\n'),
    );
    expect(report.requests[0]).toMatchObject({ network: 2, measured: 2, changes: 0 });
  });
});
