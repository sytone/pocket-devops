import { describe, expect, it } from 'vitest';
import { isProblem, parseLogLine, parseLogLines } from './logs';

describe('parseLogLine', () => {
  it('splits the timestamp from the text', () => {
    const line = parseLogLine('2026-03-04T10:11:12.1234567Z Restoring packages', 7);
    expect(line).toEqual({
      number: 7,
      time: '10:11:12',
      text: 'Restoring packages',
      kind: 'plain',
    });
  });

  it('classifies the Azure Pipelines markers', () => {
    expect(parseLogLine('2026-03-04T10:11:12.0Z ##[error]Boom', 1)).toMatchObject({
      kind: 'error',
      text: 'Boom',
    });
    expect(parseLogLine('##[warning]Careful', 1)).toMatchObject({
      kind: 'warning',
      text: 'Careful',
    });
    expect(parseLogLine('##[section]Starting: Build', 1)).toMatchObject({ kind: 'section' });
    expect(parseLogLine('##[command]dotnet build', 1)).toMatchObject({ kind: 'command' });
  });

  it('drops group terminators and ANSI colour codes', () => {
    expect(parseLogLine('##[endgroup]', 1).text).toBe('');
    expect(parseLogLine('\u001b[31mred\u001b[0m text', 1).text).toBe('red text');
  });

  it('keeps lines without a timestamp as they are', () => {
    expect(parseLogLine('plain output', 1)).toMatchObject({
      time: undefined,
      text: 'plain output',
    });
  });
});

describe('parseLogLines', () => {
  it('numbers lines from the chunk offset', () => {
    const lines = parseLogLines(['a', '##[error]b'], 101);
    expect(lines.map((l) => l.number)).toEqual([101, 102]);
    expect(lines.filter(isProblem)).toHaveLength(1);
  });
});
