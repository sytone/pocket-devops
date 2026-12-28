#!/usr/bin/env node
// Read-only end-to-end check against a running server: signs in, then GETs each major endpoint.
// Usage: node scripts/smoke.mjs [baseUrl]    (default: the local server on the configured PORT)
// PORT and DATA_DIR are resolved like the server (scripts/settings.mjs). ACCESS_CODE and SMOKE_SEARCH
// (the code search text, default README) are optional.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSettings } from './settings.mjs';

const settings = loadSettings();
const base = (process.argv[2] ?? `http://127.0.0.1:${settings.port}`).replace(/\/$/, '');
const searchText = process.env.SMOKE_SEARCH ?? 'README';
const code =
  process.env.ACCESS_CODE ?? readFileSync(join(settings.dataDir, 'access-code'), 'utf8').trim();

const results = [];
let cookie = '';

async function call(path, { method = 'GET', body, expectStatus = 200 } = {}) {
  const headers = { Accept: 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET') headers['x-pocket-request'] = '1';
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + path, {
    method,
    headers,
    body: body && JSON.stringify(body),
  });
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    // not JSON
  }
  return { status: response.status, ok: response.status === expectStatus, json, text };
}

async function check(name, run) {
  const started = Date.now();
  try {
    const detail = await run();
    results.push({ name, ok: true, ms: Date.now() - started, detail });
  } catch (error) {
    results.push({
      name,
      ok: false,
      ms: Date.now() - started,
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}

function must(condition, message) {
  if (!condition) throw new Error(message);
}

const get = async (path) => {
  const response = await call(path);
  must(response.ok, `${path} answered ${response.status}: ${response.text.slice(0, 160)}`);
  return response.json;
};

await check('web app is served', async () => {
  const response = await fetch(base + '/', { headers: { Accept: 'text/html' } });
  const html = await response.text();
  must(
    response.status === 200 && html.includes('<div id="root">'),
    `GET / answered ${response.status}`,
  );
  return 'index.html';
});

await check('rejects API calls without a session', async () => {
  const response = await call('/api/projects', { expectStatus: 401 });
  must(response.ok, `expected 401, got ${response.status}`);
});

await check('signs in with the access code', async () => {
  const response = await call('/api/auth/login', { method: 'POST', body: { code } });
  must(response.ok && cookie, `login answered ${response.status}: ${response.text.slice(0, 160)}`);
});

let user;
await check('Azure DevOps token works', async () => {
  const health = await get('/api/health');
  must(health.auth.ok, `${health.auth.error ?? 'not signed in'} ${health.auth.hint ?? ''}`);
  user = await get('/api/me');
  return `${user.displayName} (${health.organization}/${health.defaultProject})`;
});

const count = (value) => (Array.isArray(value) ? value.length : (value?.items?.length ?? '?'));

await check('projects', async () => `${count(await get('/api/projects'))} projects`);
await check(
  'work items: assigned to me',
  async () => `${count(await get('/api/workitems?scope=assignedToMe&limit=5'))} items`,
);
await check(
  'work item metadata',
  async () => `${count(await get('/api/workitems/meta/types'))} types`,
);
await check('queries', async () => `${count(await get('/api/queries'))} folders`);

let repo;
await check('repositories', async () => {
  const list = await get('/api/repos');
  must(count(list) > 0, 'no repositories');
  repo = (list.items ?? list)[0].name;
  return `${count(list)} repos`;
});
await check(
  'branches',
  async () => `${count(await get(`/api/repos/${encodeURIComponent(repo)}/refs?limit=5`))} refs`,
);
await check(
  'file tree',
  async () => `${count(await get(`/api/repos/${encodeURIComponent(repo)}/tree`))} entries`,
);
await check(
  'commits',
  async () =>
    `${count(await get(`/api/repos/${encodeURIComponent(repo)}/commits?limit=5`))} commits`,
);
await check(
  'pull requests',
  async () => `${count(await get('/api/pullrequests?status=all&limit=5'))} PRs`,
);
await check('pipelines', async () => `${count(await get('/api/pipelines'))} pipelines`);
await check('runs', async () => `${count(await get('/api/runs?limit=5'))} runs`);
await check(
  'code search',
  async () =>
    `${(await get(`/api/search/code?q=${encodeURIComponent(searchText)}&limit=3`)).total} matches`,
);

const width = Math.max(...results.map((r) => r.name.length));
for (const r of results) {
  console.log(
    `${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(width)}  ${String(r.ms).padStart(5)} ms  ${r.detail ?? ''}`,
  );
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed against ${base}`);
process.exit(failed ? 1 : 0);
