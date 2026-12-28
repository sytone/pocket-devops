import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  filtersFromParams,
  filtersToParams,
  narrowingCount,
  patchFilters,
  toRunQuery,
  type RunFilters,
} from './filters';

const parse = (search: string) => filtersFromParams(new URLSearchParams(search));

describe('filtersFromParams', () => {
  it('defaults to everything', () => {
    expect(parse('')).toEqual({
      ...DEFAULT_FILTERS,
      result: undefined,
      pipeline: undefined,
      branch: undefined,
      reason: undefined,
    });
  });

  it('reads known values and ignores unknown ones', () => {
    expect(parse('status=completed&result=failed&mine=1&pipeline=7&branch=main&reason=ci')).toEqual(
      {
        status: 'completed',
        result: 'failed',
        mine: true,
        pipeline: 7,
        branch: 'main',
        reason: 'ci',
      },
    );
    expect(parse('status=bogus&reason=nope&pipeline=abc')).toMatchObject({
      status: 'all',
      reason: undefined,
      pipeline: undefined,
    });
  });

  it('only honours a result while completed', () => {
    expect(parse('status=inProgress&result=failed').result).toBeUndefined();
  });
});

describe('filtersToParams', () => {
  it('omits defaults and keeps unrelated params', () => {
    const next = filtersToParams(new URLSearchParams('tab=runs&status=completed'), {
      ...DEFAULT_FILTERS,
    });
    expect(next.toString()).toBe('tab=runs');
  });

  it('round-trips', () => {
    const filters: RunFilters = {
      status: 'completed',
      result: 'failed',
      mine: true,
      pipeline: 7,
      branch: 'dev/x',
      reason: 'manual',
    };
    expect(filtersFromParams(filtersToParams(new URLSearchParams(), filters))).toEqual(filters);
  });
});

describe('patchFilters', () => {
  const base: RunFilters = {
    status: 'completed',
    result: 'failed',
    mine: false,
    pipeline: 7,
    branch: 'main',
  };

  it('clears the branch when the pipeline changes', () => {
    expect(patchFilters(base, { pipeline: 8 }).branch).toBeUndefined();
    expect(patchFilters(base, { pipeline: undefined }).branch).toBeUndefined();
  });

  it('keeps the branch when only other filters change', () => {
    expect(patchFilters(base, { mine: true }).branch).toBe('main');
  });

  it('clears the result when leaving completed', () => {
    expect(patchFilters(base, { status: 'inProgress' }).result).toBeUndefined();
    expect(patchFilters(base, { result: 'canceled' }).result).toBe('canceled');
  });
});

describe('toRunQuery', () => {
  it('maps filters to the API query', () => {
    expect(
      toRunQuery({
        status: 'completed',
        result: 'failed',
        mine: true,
        pipeline: 7,
        branch: 'main',
        reason: 'ci',
      }),
    ).toEqual({
      status: 'completed',
      result: 'failed',
      requestedBy: 'me',
      definitionId: 7,
      branch: 'main',
      reason: 'ci',
    });
  });

  it('prefers the pipeline fixed by the screen and drops a branch with no pipeline', () => {
    expect(toRunQuery({ ...DEFAULT_FILTERS, pipeline: 3 }, 9)).toMatchObject({ definitionId: 9 });
    expect(toRunQuery({ ...DEFAULT_FILTERS, branch: 'main' })).toEqual({ status: 'all' });
  });
});

describe('narrowingCount', () => {
  it('counts narrowing filters but not the locked pipeline', () => {
    expect(narrowingCount(DEFAULT_FILTERS)).toBe(0);
    expect(
      narrowingCount({ status: 'completed', mine: true, pipeline: 7, branch: 'x', reason: 'ci' }),
    ).toBe(5);
    expect(narrowingCount({ ...DEFAULT_FILTERS, pipeline: 7 }, 7)).toBe(0);
  });
});
