import {
  EMAIL_ADDRESS,
  ORG_CHART_ME,
  type DirectoryPerson,
  type DirectoryReports,
} from '@pocket/shared';
import { CACHE_POLICIES, type CacheFactory, type PolicyCache } from '../../core/cache-policy';
import { mapLimit } from '../../core/collections';
import { AppError, DirectoryError } from '../../core/errors';
import type { GraphClient } from '../../core/graph/graph-client';
import type { CredentialScope } from '../../core/token/credential-scope';

interface RawDirectoryObject {
  '@odata.type'?: string;
  id?: string;
  displayName?: string | null;
  userPrincipalName?: string | null;
  mail?: string | null;
}

interface RawPage {
  value?: RawDirectoryObject[];
  '@odata.nextLink'?: string;
}

export interface DirectoryLimits {
  /** Most people returned for one root, the root included. */
  maxPeople: number;
  /** Deepest level of reports read below the root. */
  maxDepth: number;
  /** Pages of direct reports read per manager (100 each). */
  maxPagesPerManager: number;
  /** Managers whose reports are read at the same time. */
  concurrency: number;
}

export const DIRECTORY_LIMITS: DirectoryLimits = {
  maxPeople: 2000,
  maxDepth: 12,
  maxPagesPerManager: 20,
  concurrency: 4,
};

const SELECT = '$select=id,displayName,userPrincipalName,mail';
const USER_TYPE = '#microsoft.graph.user';

/**
 * Reads everyone under one person from Microsoft Entra ID, level by level, so "Assign to" can offer
 * people outside the Azure DevOps team.
 *
 * - Graph has its own {@link CredentialScope}: results are saved per Graph principal (or credential) and
 *   epoch, and a walk during which that scope changed (another sign-in, or a token Graph rejected) is
 *   discarded rather than mixing two principals' views.
 * - A walk where some branches failed is returned with those people flagged `incomplete`, keeping what
 *   was read, but is not saved, so the next request tries again.
 */
export class DirectoryService {
  private readonly cache: PolicyCache<DirectoryReports>;

  constructor(
    private readonly graph: GraphClient,
    private readonly graphScope: CredentialScope,
    caches: CacheFactory,
    private readonly limits: DirectoryLimits = DIRECTORY_LIMITS,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.cache = caches.create<DirectoryReports>(CACHE_POLICIES.orgChart);
  }

  /** `root` is `me`, an address or an Entra object id, already normalized. */
  async reports(root: string, options: { refresh?: boolean } = {}): Promise<DirectoryReports> {
    const scope = await this.scopeKey();
    const key = `${scope}|${root}`;
    if (options.refresh) this.cache.invalidate(key);
    const result = await this.cache.getOrLoad(key, async () => {
      const walked = await this.walk(root);
      if ((await this.scopeKey()) !== scope)
        throw new DirectoryError(
          'The directory sign-in changed while the org chart was read; try again.',
        );
      return walked;
    });
    if (result.unavailableBranches > 0) this.cache.invalidate(key);
    return result;
  }

  private async scopeKey(): Promise<string> {
    try {
      return await this.graphScope.key();
    } catch (error) {
      throw new DirectoryError(
        'Could not get a Microsoft Graph token from the Azure CLI.',
        error instanceof AppError ? error.hint : 'On the host PC run: az login',
        502,
        { cause: error },
      );
    }
  }

  private async walk(root: string): Promise<DirectoryReports> {
    const top = toPerson(await this.findRoot(root), 0);
    if (!top) throw new DirectoryError('That directory entry is not a person.', undefined, 404);

    const people: DirectoryPerson[] = [top];
    const seen = new Set([top.id.toLowerCase()]);
    let truncated = false;
    let unavailableBranches = 0;
    let level: DirectoryPerson[] = [top];

    for (let depth = 1; level.length > 0; depth++) {
      if (depth > this.limits.maxDepth || people.length >= this.limits.maxPeople) {
        // Not read: the people on the last level may have reports of their own.
        truncated = true;
        for (const person of level) person.incomplete = true;
        break;
      }
      const branches = await mapLimit(level, this.limits.concurrency, async (manager) => ({
        manager,
        ...(await this.directReports(manager.id)),
      }));
      const next: DirectoryPerson[] = [];
      for (const { manager, reports, more, failed } of branches) {
        if (failed) unavailableBranches++;
        if (more || failed) manager.incomplete = true;
        truncated ||= more;
        for (const raw of reports) {
          const person = toPerson(raw, depth, manager.id);
          // Already seen: a cycle or someone listed twice; keep the first place they appeared.
          if (!person || seen.has(person.id.toLowerCase())) continue;
          if (people.length >= this.limits.maxPeople) {
            truncated = true;
            manager.incomplete = true;
            break;
          }
          seen.add(person.id.toLowerCase());
          people.push(person);
          next.push(person);
        }
      }
      level = next;
    }
    return {
      people,
      unavailableBranches,
      truncated,
      withoutAddress: people.filter((person) => !person.address).length,
      loadedAt: this.now().toISOString(),
    };
  }

  /**
   * `me`, an object id or user principal name directly; an address that is not a principal name is
   * looked up as an exact mail address, and must match exactly one person.
   */
  private async findRoot(root: string): Promise<RawDirectoryObject> {
    if (root === ORG_CHART_ME) return this.graph.get(`me?${SELECT}`);
    try {
      return await this.graph.get(`users/${encodeURIComponent(root)}?${SELECT}`);
    } catch (error) {
      if (!(error instanceof DirectoryError && error.status === 404) || !root.includes('@'))
        throw error;
    }
    // OData string literal: quotes are doubled; the whole filter is URL-encoded.
    const filter = encodeURIComponent(`mail eq '${root.replace(/'/g, "''")}'`);
    const page = await this.graph.get<RawPage>(`users?$filter=${filter}&${SELECT}&$top=2`);
    const matches = page.value ?? [];
    if (matches.length === 1) return matches[0]!;
    if (matches.length > 1)
      throw new DirectoryError(
        'More than one person has that address; use their Entra object id instead.',
        undefined,
        400,
      );
    throw new DirectoryError('That person was not found in the directory.', undefined, 404);
  }

  /** One manager's direct reports. Pages read before a failure or the page limit are kept. */
  private async directReports(
    managerId: string,
  ): Promise<{ reports: RawDirectoryObject[]; more: boolean; failed: boolean }> {
    const reports: RawDirectoryObject[] = [];
    let target: string | undefined =
      `users/${encodeURIComponent(managerId)}/directReports?${SELECT}&$top=100`;
    for (let page = 0; target; page++) {
      if (page >= this.limits.maxPagesPerManager) return { reports, more: true, failed: false };
      let data: RawPage;
      try {
        data = await this.graph.get<RawPage>(target);
      } catch {
        return { reports, more: false, failed: true };
      }
      reports.push(...(data.value ?? []));
      target = data['@odata.nextLink'];
    }
    return { reports, more: false, failed: false };
  }
}

/** A user with an id. Contacts, devices and entries without an id are not people in the tree. */
function toPerson(
  raw: RawDirectoryObject,
  depth: number,
  managerId?: string,
): DirectoryPerson | undefined {
  if (raw['@odata.type'] !== undefined && raw['@odata.type'] !== USER_TYPE) return undefined;
  if (!raw.id) return undefined;
  const upn = usable(raw.userPrincipalName);
  const mail = usable(raw.mail);
  const address = upn ?? mail;
  const other = upn && mail && upn.toLowerCase() !== mail.toLowerCase() ? mail : undefined;
  return {
    id: raw.id,
    displayName: raw.displayName?.trim() || address || 'Unnamed person',
    ...(address ? { address } : {}),
    ...(other ? { otherAddress: other } : {}),
    ...(managerId ? { managerId } : {}),
    depth,
  };
}

/** Guest principal names (`...#EXT#@...`) are not addresses anyone can be assigned by. */
const usable = (value: string | null | undefined): string | undefined => {
  const text = value?.trim();
  return text && !text.includes('#EXT#') && EMAIL_ADDRESS.test(text) ? text : undefined;
};
