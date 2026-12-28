import { useQuery } from '@tanstack/react-query';
import type {
  CurrentUser,
  HealthInfo,
  MentionAlias,
  ProjectSummary,
  SessionInfo,
  TeamSummary,
} from '@pocket/shared';
import { api, request } from './client';

/** Not project scoped and not cached by the data provider: it decides whether the app can load at all. */
export const fetchSession = (): Promise<SessionInfo> =>
  request<SessionInfo>('/api/session', { unscoped: true });

export const fetchHealth = (): Promise<HealthInfo> =>
  request<HealthInfo>('/api/health', { unscoped: true });

export const login = (code: string): Promise<{ authenticated: boolean }> =>
  request('/api/auth/login', { method: 'POST', body: { code }, unscoped: true });

export const logout = (): Promise<{ authenticated: boolean }> =>
  request('/api/auth/logout', { method: 'POST', body: {}, unscoped: true });

/** The signed-in Azure DevOps user. Identity never changes within a session, so keep it. */
export function useCurrentUser() {
  return useQuery({
    queryKey: ['me'],
    queryFn: ({ signal }) => api.get<CurrentUser>('/api/me', undefined, signal),
    staleTime: Infinity,
  });
}

export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: ({ signal }) => request<ProjectSummary[]>('/api/projects', { signal, unscoped: true }),
    staleTime: 10 * 60_000,
  });
}

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    staleTime: 60_000,
  });
}

export function useTeams() {
  return useQuery({
    queryKey: ['teams'],
    queryFn: ({ signal }) => api.get<TeamSummary[]>('/api/teams', undefined, signal),
    staleTime: 10 * 60_000,
  });
}

const NO_ALIASES: readonly MentionAlias[] = [];

/**
 * The organization's `@alias` mentions (MENTION_ALIASES). Server configuration, so it only changes on
 * restart. `failed` tells "could not load" apart from "none configured".
 */
export function useMentionAliases(): { aliases: readonly MentionAlias[]; failed: boolean } {
  const { data, isError } = useQuery({
    queryKey: ['mentions'],
    queryFn: ({ signal }) => request<MentionAlias[]>('/api/mentions', { signal, unscoped: true }),
    staleTime: Infinity,
  });
  return { aliases: data ?? NO_ALIASES, failed: isError };
}
