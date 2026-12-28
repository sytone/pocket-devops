import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useUrlParam } from './url-state';

const wrapper = (initial: string) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(MemoryRouter, { initialEntries: [initial] }, children);
  };

function setup(initial: string) {
  return renderHook(
    () => {
      const [q, setQ] = useUrlParam<string>('q', '');
      const [scope, setScope] = useUrlParam<string>('scope', 'workitems');
      return { q, setQ, scope, setScope, search: useLocation().search };
    },
    { wrapper: wrapper(initial) },
  );
}

describe('useUrlParam', () => {
  it('reads values and falls back to the default', () => {
    expect(setup('/search?q=meter').result.current).toMatchObject({
      q: 'meter',
      scope: 'workitems',
    });
  });

  it('drops the parameter when set to its default or cleared', () => {
    const { result } = setup('/search?q=a&scope=code');
    act(() => result.current.setScope('workitems'));
    expect(result.current.search).toBe('?q=a');
    act(() => result.current.setQ(undefined));
    expect(result.current.search).toBe('');
  });

  it('keeps other parameters when a delayed setter from an older render fires', () => {
    const { result } = setup('/search');
    const staleSetQ = result.current.setQ;
    act(() => result.current.setScope('code'));
    act(() => staleSetQ('foo'));
    expect(new URLSearchParams(result.current.search).get('scope')).toBe('code');
    expect(new URLSearchParams(result.current.search).get('q')).toBe('foo');
  });
});
