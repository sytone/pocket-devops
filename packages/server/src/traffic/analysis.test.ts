import { describe, expect, it } from 'vitest';
import { analyzeTraffic, formatReport, parseRecord, verdict } from './analysis';
import type { TrafficRecord } from './file-traffic-log';

const line = (over: Partial<TrafficRecord> & { t: number }): string =>
  JSON.stringify({ v: 1, o: 'net', k: 'json', c: 'ado:wit/workitems', rq: 'aaaa', ...over });

const HOUR = 3_600_000;

describe('parseRecord', () => {
  it('rejects malformed, truncated and corrupt lines instead of letting them skew totals', () => {
    expect(parseRecord('{"v":1,"t":1,"o":"net"')).toBeUndefined();
    expect(parseRecord(line({ t: 1e30 }))).toBeUndefined();
    expect(parseRecord(line({ t: 1, b: 'bad' as unknown as number }))).toBeUndefined();
    expect(parseRecord(line({ t: 1, ms: -5 }))).toBeUndefined();
    expect(parseRecord(line({ t: 1, k: 'weird' as TrafficRecord['k'] }))).toBeUndefined();
    expect(parseRecord(JSON.stringify({ v: 2, t: 1 }))).toBeUndefined();
    expect(parseRecord(line({ t: 1, b: 10 }))).toMatchObject({ b: 10 });
  });
});

describe('analyzeTraffic', () => {
  it('does not call a request stable on one answer', () => {
    const report = analyzeTraffic([line({ t: 0, rs: 'r1' })]);
    expect(verdict(report.requests[0]!)).toBe('not enough answers to judge');
    expect(report.categories[0]!.stable).toBe(0);
  });

  it('measures how long identical answers persisted and counts changes in time order', () => {
    const report = analyzeTraffic([
      line({ t: 3 * HOUR, rs: 'r2' }),
      line({ t: 0, rs: 'r1' }),
      line({ t: 2 * HOUR, rs: 'r1' }),
      line({ t: 4 * HOUR, rs: 'r2', b: 100 }),
      line({ t: 5 * HOUR, o: 'err', s: 500 }),
    ]);
    const stats = report.requests[0]!;
    expect(stats).toMatchObject({
      network: 4,
      errors: 1,
      measured: 4,
      changes: 1,
      distinctResults: 2,
    });
    expect(stats.longestUnchangedMs).toBe(2 * HOUR);
    expect(stats.bytes).toBe(100);
    expect(verdict(stats)).toBe('changed 1× in 4 answers');
  });

  it('separates unmeasured stream answers from evidence', () => {
    const report = analyzeTraffic([line({ t: 0, k: 'raw' }), line({ t: 1, k: 'raw' })]);
    expect(report.requests[0]).toMatchObject({ network: 2, unmeasured: 2, measured: 0 });
    expect(verdict(report.requests[0]!)).toMatch(/not measured/);
  });

  it('keeps policy-cache reuses out of upstream totals and out of the per-request table', () => {
    const report = analyzeTraffic([
      line({ t: 0, rs: 'r', rq: 'net1' }),
      line({ t: 1, rs: 'r', rq: 'net1' }),
      line({ t: 2, o: 'hit', k: 'cache', c: 'cache:team-members', rq: 'policy1' }),
      line({ t: 3, o: 'hit', k: 'avatar', c: 'ado:graphprofile/memberavatars', rq: 'pic' }),
      'garbage',
    ]);
    expect(report.totals).toEqual({
      network: 2,
      errors: 0,
      localFailures: 0,
      attempts: 0,
      hits: 1,
      bytes: 0,
      policyReuses: 1,
    });
    expect(report.malformed).toBe(1);
    const text = formatReport(report);
    expect(text).toContain('cache:team-members');
    expect(text).toMatch(/Most repeated upstream requests \(top 1\)\nnet1/);
    expect(text).not.toMatch(/policy1/);
    expect(text).toContain('1 unreadable line(s) skipped.');
  });

  it('separates HTTP attempts from logical calls and keeps local failures out of upstream totals', () => {
    const report = analyzeTraffic([
      line({ t: 0, rs: 'r', rq: 'q', a: 3 }),
      line({ t: 1, o: 'err', rq: 'q', s: 502, a: 3 }),
      line({ t: 2, o: 'err', rq: 'q', s: 401, a: 0 }),
      line({ t: 3, rq: 'q', a: 2.5 }),
      line({ t: 4, rq: 'q', a: -1 }),
    ]);
    expect(report.malformed).toBe(2);
    expect(report.totals).toMatchObject({ network: 1, errors: 1, localFailures: 1, attempts: 6 });
    const text = formatReport(report);
    expect(text).toContain(
      '2 logical calls reached Azure DevOps (1 answered, 1 failed) using 6 HTTP attempts',
    );
    expect(text).toContain('1 call(s) failed on this PC before anything was sent');
  });

  it('reports an empty or unreadable history without failing', () => {
    expect(formatReport(analyzeTraffic([]))).toBe('No traffic recorded yet.');
    expect(formatReport(analyzeTraffic(['{', '']))).toContain('1 unreadable line(s) skipped.');
  });
});
