import { useCallback, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  normalizeOrgChartRoot,
  ORG_CHART_OFF,
  type DirectoryReports,
  type DirectorySettings,
} from '@pocket/shared';
import { useProject } from '@/app/ProjectProvider';
import { readStored, storageKey, writeStored } from '@/lib/storage';
import { request } from './client';
import { useCurrentUser } from './meta';

/** The installation's default org chart root (DIRECTORY_ROOT). Server configuration: read once. */
export function useDirectorySettings() {
  return useQuery({
    queryKey: ['directory', 'settings'],
    queryFn: ({ signal }) =>
      request<DirectorySettings>('/api/directory', { signal, unscoped: true }),
    staleTime: Infinity,
  });
}

/** Cached per organization, signed-in account and root, so another account never sees this one's chart. */
const reportsKey = (scope: DirectoryScope, root: string) =>
  ['directory', 'reports', scope.organization, scope.account ?? '', root] as const;

interface DirectoryScope {
  organization: string;
  account?: string;
}

function useDirectoryScope(): DirectoryScope {
  const { organization } = useProject();
  const me = useCurrentUser();
  return { organization, account: me.data?.id };
}

const fetchReports = (root: string, refresh: boolean, signal?: AbortSignal) =>
  request<DirectoryReports>('/api/directory/reports', {
    method: 'POST',
    body: refresh ? { root, refresh } : { root },
    signal,
    unscoped: true,
  });

/**
 * Everyone under `root` in the directory. Read once per root and kept for the session (the server keeps
 * it for hours), so typing in the picker never goes to the directory.
 */
export function useDirectoryReports(root: string | undefined, enabled: boolean) {
  const scope = useDirectoryScope();
  return useQuery({
    queryKey: reportsKey(scope, root ?? ORG_CHART_OFF),
    queryFn: ({ signal }) => fetchReports(root!, false, signal),
    enabled: enabled && Boolean(scope.account) && root !== undefined && root !== ORG_CHART_OFF,
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
  });
}

/** Reads the directory again, bypassing the saved copy on the server too. */
export function useRefreshDirectory() {
  const queryClient = useQueryClient();
  const scope = useDirectoryScope();
  return useMutation({
    mutationFn: (root: string) => fetchReports(root, true),
    onSuccess: (data, root) => queryClient.setQueryData(reportsKey(scope, root), data),
  });
}

/** Who the choice belongs to: per organization and per signed-in account. */
const rootKey = (organization: string, account: string) =>
  storageKey(`directory.root.${encodeURIComponent(account.toLowerCase())}`, { organization });

/**
 * The org chart root "Assign to" uses: the one chosen in Settings for this organization and account,
 * else the installation default, else off. Undefined while it cannot be known yet.
 */
export function useOrgChartRoot(): {
  root: string | undefined;
  setRoot: (root: string) => void;
} {
  const { organization } = useProject();
  const me = useCurrentUser();
  const settings = useDirectorySettings();
  const account = me.data?.id;
  const key = account ? rootKey(organization, account) : undefined;
  const [chosen, setChosen] = useState<{ key?: string; value?: string }>({});
  const stored =
    chosen.key === key && key
      ? chosen.value
      : key
        ? normalizeOrgChartRoot(readStored(key))
        : undefined;

  const setRoot = useCallback(
    (root: string) => {
      const value = normalizeOrgChartRoot(root);
      if (!key || !value) return;
      writeStored(key, value);
      setChosen({ key, value });
    },
    [key],
  );

  let root: string | undefined;
  if (stored) root = stored;
  else if (settings.data) root = normalizeOrgChartRoot(settings.data.defaultRoot) ?? ORG_CHART_OFF;
  else if (settings.isError) root = ORG_CHART_OFF;
  return { root: key ? root : undefined, setRoot };
}
