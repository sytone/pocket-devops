import type {
  AuthStatus,
  CurrentUser,
  IdentityRef,
  ProjectDetail,
  ProjectSummary,
  TeamSummary,
} from '@pocket/shared';
import { CACHE_POLICIES, type CacheFactory } from '../../core/cache-policy';
import { AppError } from '../../core/errors';
import type { AdoEndpoints } from '../../core/http/ado-endpoints';
import type { AdoHttp } from '../../core/http/ado-http';
import { mapIdentity, mediaUrl, type RawIdentity } from '../../core/mapping';
import type { TokenProvider } from '../../core/token/token-provider';

interface RawConnectionData {
  authenticatedUser: {
    id: string;
    subjectDescriptor?: string;
    providerDisplayName?: string;
    customDisplayName?: string;
    properties?: { Account?: { $value?: string } };
  };
}

interface RawProject {
  id: string;
  name: string;
  description?: string;
  state: string;
  lastUpdateTime?: string;
  defaultTeam?: { id: string; name: string };
}

interface RawTeam {
  id: string;
  name: string;
  description?: string;
}

interface RawTeamMember {
  identity: RawIdentity;
}

interface Listing<T> {
  value: T[];
}

/** Anything that can say who the signed-in user is. */
export interface CurrentUserProvider {
  getCurrentUser(): Promise<CurrentUser>;
}

const TEAM_PAGE = 200;
const MAX_TEAMS = 2000;

/** Identity, projects and teams: the ambient context every other module relies on. */
export class MetaService implements CurrentUserProvider {
  private readonly currentUser;
  private readonly projectList;
  private readonly projectDetail;
  private readonly teams;
  private readonly members;

  constructor(
    private readonly http: AdoHttp,
    private readonly endpoints: AdoEndpoints,
    private readonly tokens: TokenProvider,
    caches: CacheFactory,
  ) {
    // Each kind of data gets the window that matches how often it changes (see CACHE_POLICIES).
    this.currentUser = caches.create<CurrentUser>(CACHE_POLICIES.currentUser);
    this.projectList = caches.create<ProjectSummary[]>(CACHE_POLICIES.projects);
    this.projectDetail = caches.create<ProjectDetail>(CACHE_POLICIES.projects);
    this.teams = caches.create<TeamSummary[]>(CACHE_POLICIES.teams);
    this.members = caches.create<IdentityRef[]>(CACHE_POLICIES.teamMembers);
  }

  getCurrentUser(): Promise<CurrentUser> {
    return this.currentUser.getOrLoad('me', async () => {
      const data = await this.http.json<RawConnectionData>({
        url: this.endpoints.org('_apis/connectionData'),
        apiVersion: '7.1-preview.1',
      });
      const user = data.authenticatedUser;
      const account = user.properties?.Account?.$value;
      return {
        id: user.id,
        displayName: user.customDisplayName ?? user.providerDisplayName ?? account ?? 'Me',
        uniqueName: account ?? user.providerDisplayName ?? '',
        imageUrl: user.subjectDescriptor
          ? mediaUrl(
              this.endpoints.org(`_apis/GraphProfile/MemberAvatars/${user.subjectDescriptor}`),
            )
          : undefined,
        organization: this.endpoints.organization,
      };
    });
  }

  async getAuthStatus(): Promise<AuthStatus> {
    try {
      const token = await this.tokens.getToken();
      return {
        ok: true,
        user: token.user,
        expiresOn: new Date(Math.min(token.expiresOn, 8.64e15)).toISOString(),
      };
    } catch (error) {
      if (error instanceof AppError) return { ok: false, error: error.message, hint: error.hint };
      throw error;
    }
  }

  listProjects(): Promise<ProjectSummary[]> {
    return this.projectList.getOrLoad('list', async () => {
      const data = await this.http.json<Listing<RawProject>>({
        url: this.endpoints.org('_apis/projects'),
        query: { $top: 500, stateFilter: 'wellFormed' },
      });
      return data.value
        .map(({ id, name, description, state, lastUpdateTime }) => ({
          id,
          name,
          description,
          state,
          lastUpdateTime,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    });
  }

  getProject(project: string): Promise<ProjectDetail> {
    return this.projectDetail.getOrLoad(project, async () => {
      const raw = await this.http.json<RawProject>({
        url: this.endpoints.org(`_apis/projects/${encodeURIComponent(project)}`),
      });
      return {
        id: raw.id,
        name: raw.name,
        description: raw.description,
        state: raw.state,
        lastUpdateTime: raw.lastUpdateTime,
        defaultTeam: raw.defaultTeam
          ? { id: raw.defaultTeam.id, name: raw.defaultTeam.name }
          : undefined,
      };
    });
  }

  listTeams(project: string): Promise<TeamSummary[]> {
    return this.teams.getOrLoad(project, async () => {
      const teams: TeamSummary[] = [];
      for (let skip = 0; skip < MAX_TEAMS; skip += TEAM_PAGE) {
        const page = await this.http.json<Listing<RawTeam>>({
          url: this.endpoints.org(`_apis/projects/${encodeURIComponent(project)}/teams`),
          query: { $top: TEAM_PAGE, $skip: skip },
        });
        teams.push(...page.value.map(({ id, name, description }) => ({ id, name, description })));
        if (page.value.length < TEAM_PAGE) break;
      }
      return teams.sort((a, b) => a.name.localeCompare(b.name));
    });
  }

  listTeamMembers(project: string, teamId: string): Promise<IdentityRef[]> {
    return this.members.getOrLoad(`members:${project}:${teamId}`, async () => {
      const data = await this.http.json<Listing<RawTeamMember>>({
        url: this.endpoints.org(
          `_apis/projects/${encodeURIComponent(project)}/teams/${encodeURIComponent(teamId)}/members`,
        ),
        query: { $top: 500 },
      });
      return data.value
        .filter((member) => !member.identity.isContainer)
        .map((member) => mapIdentity(member.identity))
        .filter((identity): identity is IdentityRef => identity !== undefined)
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
    });
  }
}
