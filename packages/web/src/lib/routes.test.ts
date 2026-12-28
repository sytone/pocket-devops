import { describe, expect, it } from 'vitest';
import { routes } from './routes';

describe('routes', () => {
  it('builds plain paths', () => {
    expect(routes.workItem(42)).toBe('/work/42');
    expect(routes.pullRequest(7)).toBe('/code/pr/7');
    expect(routes.run(9)).toBe('/pipelines/run/9');
    expect(routes.pipeline(3)).toBe('/pipelines/def/3');
  });

  it('adds only the params that are set', () => {
    expect(routes.workItems()).toBe('/work');
    expect(routes.workItems({ view: 'sprint' })).toBe('/work?view=sprint');
    expect(routes.search({ q: 'meter', scope: undefined })).toBe('/search?q=meter');
    expect(routes.code({ tab: 'prs' })).toBe('/code?tab=prs');
  });

  it('encodes repository names and file paths', () => {
    expect(routes.repo('fabrikam web')).toBe('/code/repos/fabrikam%20web');
    expect(routes.file('storefront', { path: '/src/a b.ts', ref: 'feature/x', line: 12 })).toBe(
      '/code/repos/storefront/file?path=%2Fsrc%2Fa+b.ts&ref=feature%2Fx&line=12',
    );
  });
});
