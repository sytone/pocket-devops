import { describe, expect, it } from 'vitest';
import { ProcessCommandRunner } from './command-runner';

describe('ProcessCommandRunner', () => {
  const runner = new ProcessCommandRunner();

  it.each([
    ['semicolon chaining', ['a; calc']],
    ['pipe', ['a | b']],
    ['ampersand', ['a & b']],
    ['backtick', ['`whoami`']],
    ['dollar expansion', ['$(whoami)']],
    ['redirect', ['> out.txt']],
    ['quote', ['"a']],
  ])('refuses %s in an argument', async (_name, args) => {
    await expect(runner.run('node', args)).rejects.toThrow(/unsafe token/);
  });

  it('refuses an unsafe command name', async () => {
    await expect(runner.run('node && calc', [])).rejects.toThrow(/unsafe token/);
  });

  it('runs a plain command and captures output', async () => {
    const result = await runner.run('node', ['--version']);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toMatch(/^v\d+\./);
  });

  it('reports a command that cannot be found without throwing', async () => {
    const result = await runner.run('definitely-not-a-real-command-xyz', ['--help']);
    expect(result.exitCode).not.toBe(0);
  });
});
