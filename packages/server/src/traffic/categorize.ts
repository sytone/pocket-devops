/**
 * Coarse, low-cardinality label for an Azure DevOps URL, e.g. `ado:wit/workitems` or
 * `ado:git/repositories/pullrequests`. Only fixed API words from {@link API_WORDS} are kept, so names
 * of organizations, projects, repositories, ids and query strings never appear.
 */
export function categorize(rawUrl: string | undefined): string {
  if (!rawUrl) return 'unknown';
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return 'unknown';
  }
  const host = url.hostname.toLowerCase();
  const service = host.startsWith('vssps.')
    ? 'vssps'
    : host.startsWith('almsearch.')
      ? 'search'
      : host === 'dev.azure.com' || host.endsWith('.visualstudio.com')
        ? 'ado'
        : 'other';

  const segments = url.pathname.toLowerCase().split('/');
  const apis = segments.indexOf('_apis');
  if (apis < 0) return `${service}:other`;
  const words = segments
    .slice(apis + 1)
    .filter((segment) => API_WORDS.has(segment))
    .slice(0, MAX_WORDS);
  return `${service}:${words.length ? words.join('/') : 'other'}`;
}

const MAX_WORDS = 3;

/** Resource names from the Azure DevOps REST API reference. Anything else in a path is dropped. */
const API_WORDS = new Set([
  'wit',
  'workitems',
  'workitemsbatch',
  'wiql',
  'workitemtypes',
  'workitemtypecategories',
  'states',
  'classificationnodes',
  'areas',
  'iterations',
  'tags',
  'comments',
  'updates',
  'revisions',
  'attachments',
  'queries',
  'fields',
  'git',
  'repositories',
  'pullrequests',
  'pullrequestquery',
  'threads',
  'changes',
  'commits',
  'commitsbatch',
  'items',
  'itemsbatch',
  'refs',
  'diffs',
  'stats',
  'branches',
  'annotatedtags',
  'pushes',
  'blobs',
  'trees',
  'reviewers',
  'statuses',
  'labels',
  'properties',
  'policy',
  'evaluations',
  'configurations',
  'build',
  'builds',
  'definitions',
  'timeline',
  'logs',
  'artifacts',
  'test',
  'testresults',
  'runs',
  'results',
  'resultsummarybybuild',
  'resultdetailsbybuild',
  'pipelines',
  'projects',
  'teams',
  'members',
  'connectiondata',
  'graph',
  'graphprofile',
  'memberavatars',
  'search',
  'codesearchresults',
  'workitemsearchresults',
  'work',
  'teamsettings',
  'backlogs',
  'identities',
  'profile',
  'profiles',
]);
