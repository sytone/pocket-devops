import type { FastifyInstance } from 'fastify';
import type { HealthInfo, MentionAlias } from '@pocket/shared';
import type { MetaService } from './meta.service';

export interface MetaRouteDeps {
  meta: MetaService;
  organization: string;
  defaultProject: string;
  version: string;
  mentionAliases: readonly MentionAlias[];
}

export function registerMetaRoutes(
  app: FastifyInstance,
  { meta, organization, defaultProject, version, mentionAliases }: MetaRouteDeps,
): void {
  app.get('/api/health', async (): Promise<HealthInfo> => {
    const auth = await meta.getAuthStatus();
    return { ok: auth.ok, version, organization, defaultProject, auth };
  });

  app.get('/api/me', () => meta.getCurrentUser());

  /** This organization's mention aliases, so the composer can show what will notify whom. */
  app.get('/api/mentions', (): readonly MentionAlias[] => mentionAliases);

  app.get('/api/projects', () => meta.listProjects());

  app.get('/api/project', (request) => meta.getProject(request.project));

  app.get('/api/teams', (request) => meta.listTeams(request.project));

  app.get<{ Params: { teamId: string } }>('/api/teams/:teamId/members', (request) =>
    meta.listTeamMembers(request.project, request.params.teamId),
  );
}
