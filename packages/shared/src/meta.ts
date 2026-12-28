import type { IdentityRef } from './common';

export interface AuthStatus {
  ok: boolean;
  /** Signed-in az CLI user (or "PAT"). */
  user?: string;
  expiresOn?: string;
  error?: string;
  hint?: string;
}

export interface HealthInfo {
  ok: boolean;
  version: string;
  organization: string;
  defaultProject: string;
  auth: AuthStatus;
}

/** Whether the browser must present the access code. Served without authentication. */
export interface SessionInfo {
  authenticated: boolean;
  organization: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description?: string;
  state: string;
  lastUpdateTime?: string;
}

export interface ProjectDetail extends ProjectSummary {
  defaultTeam?: TeamSummary;
}

export interface TeamSummary {
  id: string;
  name: string;
  description?: string;
}

export interface CurrentUser extends IdentityRef {
  organization: string;
}
