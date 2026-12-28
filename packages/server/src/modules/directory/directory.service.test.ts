import { describe, expect, it, vi } from 'vitest';
import { CacheFactory } from '../../core/cache-policy';
import { DirectoryError } from '../../core/errors';
import type { GraphClient } from '../../core/graph/graph-client';
import { CredentialScope } from '../../core/token/credential-scope';
import type { AccessToken, TokenProvider } from '../../core/token/token-provider';
import { DIRECTORY_LIMITS, DirectoryService } from './directory.service';

const user = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  '@odata.type': '#microsoft.graph.user',
  id,
  displayName: name,
  userPrincipalName: `${name.toLowerCase()}@contoso.com`,
  mail: `${name.toLowerCase()}@contoso.com`,
  ...extra,
});

const reportsOf = (id: string) =>
  `users/${id}/directReports?$select=id,displayName,userPrincipalName,mail&$top=100`;

/** Avery (me) -> Bo (two pages: Cy, then Dee) ; Bo -> Eve (indirect) ; Cy -> Avery (a cycle). */
function org(): Record<string, unknown> {
  return {
    'me?$select=id,displayName,userPrincipalName,mail': user('a', 'Avery'),
    [reportsOf('a')]: { value: [user('b', 'Bo')] },
    [reportsOf('b')]: {
      value: [user('c', 'Cy')],
      '@odata.nextLink': 'https://graph.microsoft.com/v1.0/next-bo',
    },
    'https://graph.microsoft.com/v1.0/next-bo': { value: [user('d', 'Dee')] },
    [reportsOf('c')]: { value: [user('a', 'Avery')] },
    [reportsOf('d')]: { value: [user('e', 'Eve', { mail: 'eve.alt@contoso.com' })] },
    [reportsOf('e')]: { value: [] },
  };
}

function setup(responses = org(), limits = DIRECTORY_LIMITS) {
  const get = vi.fn(async (target: string) => {
    const value = responses[target];
    if (value instanceof Error) throw value;
    if (value === undefined) throw new DirectoryError('missing', undefined, 404);
    return value;
  });
  const graph: GraphClient = { get: get as GraphClient['get'] };
  let subject = 'tenant:one';
  const inner: TokenProvider = {
    getToken: async (): Promise<AccessToken> => ({
      scheme: 'Bearer',
      value: `t-${subject}`,
      expiresOn: Date.now() + 3_600_000,
      subject,
    }),
    invalidate: () => {},
  };
  const graphScope = new CredentialScope(inner);
  const adoScope = new CredentialScope(inner);
  const service = new DirectoryService(graph, graphScope, new CacheFactory(adoScope), limits);
  return { service, get, switchPrincipal: (next: string) => (subject = next), graphScope };
}

const names = (people: { displayName: string }[]) => people.map((p) => p.displayName);

describe('DirectoryService', () => {
  it('finds direct and indirect reports across pages, once each, despite a cycle', async () => {
    const { service } = setup();
    const result = await service.reports('me');
    expect(names(result.people)).toEqual(['Avery', 'Bo', 'Cy', 'Dee', 'Eve']);
    expect(result.people.find((p) => p.displayName === 'Eve')).toMatchObject({
      managerId: 'd',
      depth: 3,
      address: 'eve@contoso.com',
      otherAddress: 'eve.alt@contoso.com',
    });
    expect(result).toMatchObject({ unavailableBranches: 0, truncated: false, withoutAddress: 0 });
  });

  it('keeps people without an address in the tree (not assignable) and still reads their reports', async () => {
    const responses = org();
    responses[reportsOf('a')] = {
      value: [
        user('b', 'Bo'),
        { '@odata.type': '#microsoft.graph.orgContact', id: 'x', displayName: 'Contact' },
        user('r', 'Restricted', { userPrincipalName: null, mail: null }),
        user('g', 'Guest', { userPrincipalName: 'guest_example.com#EXT#@contoso.com', mail: null }),
      ],
    };
    responses[reportsOf('r')] = { value: [user('u', 'Under')] };
    responses[reportsOf('g')] = { value: [] };
    responses[reportsOf('u')] = { value: [] };
    const result = await setup(responses).service.reports('me');
    expect(names(result.people)).not.toContain('Contact');
    expect(result.people.find((p) => p.id === 'r')).not.toHaveProperty('address');
    expect(result.people.find((p) => p.id === 'g')).not.toHaveProperty('address');
    expect(result.people.find((p) => p.id === 'u')).toMatchObject({
      managerId: 'r',
      address: 'under@contoso.com',
    });
    expect(result.withoutAddress).toBe(2);
  });

  it('keeps pages read before a failure, flags that branch and does not save the partial result', async () => {
    const responses = org();
    responses['https://graph.microsoft.com/v1.0/next-bo'] = new DirectoryError('throttled');
    const { service, get } = setup(responses);
    const first = await service.reports('me');
    expect(names(first.people)).toEqual(['Avery', 'Bo', 'Cy']);
    expect(first.unavailableBranches).toBe(1);
    expect(first.people.find((p) => p.id === 'b')?.incomplete).toBe(true);
    const calls = get.mock.calls.length;
    await service.reports('me');
    expect(get.mock.calls.length).toBeGreaterThan(calls); // tried again, not served from cache
  });

  it('saves a complete result per principal, reloads on refresh, and never serves it to another principal', async () => {
    const { service, get, switchPrincipal } = setup();
    await service.reports('me');
    const calls = get.mock.calls.length;
    await service.reports('me');
    expect(get.mock.calls.length).toBe(calls);
    await service.reports('me', { refresh: true });
    expect(get.mock.calls.length).toBe(calls * 2);
    switchPrincipal('tenant:two');
    await service.reports('me');
    expect(get.mock.calls.length).toBe(calls * 3);
  });

  it('discards a walk during which the Graph credential was rejected', async () => {
    const responses = org();
    const { service, graphScope } = setup(responses);
    responses[reportsOf('d')] = { value: [] };
    const original = responses[reportsOf('a')];
    let rejected = false;
    Object.defineProperty(responses, reportsOf('a'), {
      get: () => {
        if (!rejected) {
          rejected = true;
          graphScope.invalidate(); // what the Graph client does on a 401
        }
        return original;
      },
    });
    await expect(service.reports('me')).rejects.toThrow(/sign-in changed/);
    expect(names((await service.reports('me')).people)).toContain('Bo');
  });

  it('stops at its limits and says the result may be incomplete', async () => {
    const people = await setup(org(), { ...DIRECTORY_LIMITS, maxDepth: 2 }).service.reports('me');
    expect(names(people.people)).toEqual(['Avery', 'Bo', 'Cy', 'Dee']);
    expect(people.truncated).toBe(true);
    expect(people.people.find((p) => p.id === 'd')?.incomplete).toBe(true);

    const capped = await setup(org(), { ...DIRECTORY_LIMITS, maxPeople: 3 }).service.reports('me');
    expect(capped.people).toHaveLength(3);
    expect(capped.truncated).toBe(true);

    const paged = await setup(org(), {
      ...DIRECTORY_LIMITS,
      maxPagesPerManager: 1,
    }).service.reports('me');
    expect(names(paged.people)).not.toContain('Dee');
    expect(paged.people.find((p) => p.id === 'b')?.incomplete).toBe(true);
  });

  it('finds a manager by principal name, or by an exact, unambiguous mail address', async () => {
    const responses = org();
    responses['users/bo%40contoso.com?$select=id,displayName,userPrincipalName,mail'] = user(
      'b',
      'Bo',
    );
    const byUpn = await setup(responses).service.reports('bo@contoso.com');
    expect(names(byUpn.people)).toEqual(['Bo', 'Cy', 'Dee', 'Avery', 'Eve']);

    const mailQuery = `users?$filter=${encodeURIComponent("mail eq 'o''hara@contoso.com'")}&$select=id,displayName,userPrincipalName,mail&$top=2`;
    responses[mailQuery] = { value: [user('d', 'Dee')] };
    const byMail = await setup(responses).service.reports("o'hara@contoso.com");
    expect(byMail.people[0]).toMatchObject({ id: 'd' });

    responses[mailQuery] = { value: [user('d', 'Dee'), user('e', 'Eve')] };
    await expect(setup(responses).service.reports("o'hara@contoso.com")).rejects.toThrow(
      /More than one/,
    );
    responses[mailQuery] = { value: [] };
    await expect(setup(responses).service.reports("o'hara@contoso.com")).rejects.toMatchObject({
      status: 404,
    });
  });
});
