import { useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router';

/**
 * A string value kept in the URL query (`?tab=files`) so views survive reload, back/forward and sharing.
 * Setting the default value removes the parameter to keep URLs short.
 *
 * React Router's functional setter works from the params of the render that created it, so a delayed
 * caller (a debounced search box) would overwrite a parameter changed in the meantime. The latest
 * params are tracked in a ref instead.
 */
export function useUrlParam<T extends string = string>(
  key: string,
  fallback: T,
): [T, (next: T | undefined) => void] {
  const [params, setParams] = useSearchParams();
  const latest = useRef(params);
  latest.current = params;
  const value = (params.get(key) as T | null) ?? fallback;

  const setValue = useCallback(
    (next: T | undefined) => {
      const updated = new URLSearchParams(latest.current);
      if (next === undefined || next === '' || next === fallback) updated.delete(key);
      else updated.set(key, next);
      latest.current = updated;
      // Filters and tabs change in place: do not jump back to the top of the page.
      setParams(updated, { replace: true, preventScrollReset: true });
    },
    [key, fallback, setParams],
  );

  return [value, setValue];
}

/** Like useUrlParam but for an optional value with no default. */
export function useOptionalUrlParam(
  key: string,
): [string | undefined, (next: string | undefined) => void] {
  const [value, setValue] = useUrlParam<string>(key, '');
  return [value === '' ? undefined : value, (next) => setValue(next ?? '')];
}
