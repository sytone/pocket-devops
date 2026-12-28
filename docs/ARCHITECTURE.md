# Architecture

Pocket DevOps is a small monorepo (npm workspaces, TypeScript everywhere):

```
phone browser ── HTTP ──▶ Fastify gateway (packages/server) ──▶ Azure DevOps REST APIs
       ▲                         │  token from `az account get-access-token`
       └── static files ◀───────┘  serves the built React app (packages/web/dist)

packages/shared  ←  types + zod schemas imported by both sides (the single API contract)
```

The browser never talks to Azure DevOps and never sees a token. The gateway exists so the phone gets
compact, ready-to-render JSON instead of raw ADO payloads, and so credentials stay on the PC.

## Server (`packages/server/src`)

```
index.ts            process entry: load config, build app, listen, print how to connect
app.ts              assembles Fastify: plugins, hooks, routes, static web
container.ts        composition root: the only place concrete classes are wired together
config/             environment and .env parsing (zod): required ADO_ORG/ADO_PROJECT, no built-in org, repo-root discovery
auth/               access code, signed session cookie, login routes, access gate hook
http/               cross-cutting HTTP: error envelope, security headers, project scope, media proxy, static web
core/               Azure DevOps plumbing with no feature knowledge
  token/            TokenProvider interface + az CLI, PAT and caching implementations, CredentialScope
  cache-policy.ts   named freshness windows (CACHE_POLICIES), PolicyCache and CacheFactory
  http/             AdoHttp interface + fetch implementation, endpoint builder, web link builder
traffic/            sanitized local traffic history (FileTrafficLog) and its analysis (npm run traffic)
cli/                small command-line entry points (traffic-report)
net/                LAN address discovery, Dev Tunnel state and the "how to connect" banner
modules/<area>/     one folder per feature, each with the same shape:
  *.routes.ts       HTTP in/out only: validate with shared schemas, call the service
  *.service.ts      use-cases and orchestration
  *.gateway.ts      raw Azure DevOps calls (URLs, api versions, query strings)
  *.mapper.ts       raw ADO payload ➜ shared DTO (pure functions, unit tested)
  mapping/          the same, when an area has too many mappers for one file: one module per
                    concern (runs, timeline, relations, history, ...) with its test beside it
  raw-types.ts      the subset of the ADO payload we read
```

Areas: `meta` (identity, projects, teams), `workitems`, `git` (repos, files, commits, diffs),
`pullrequests`, `pipelines` (builds), `search`.

### Design decisions

- **Dependency inversion.** Services depend on `AdoHttp` and `TokenProvider` interfaces. Tests pass in
  fakes (see `app.test.ts`); production wires `FetchAdoHttp` and the az CLI provider in `container.ts`.
- **Open for extension.** A new token source (for example a PAT) is a new `TokenProvider`; nothing else
  changes. A new area is a new `modules/<area>` folder plus one line in `app.ts` and `container.ts`.
- **Single responsibility.** Routes never build ADO URLs; gateways never shape DTOs; mappers never do I/O.
- **One error envelope.** Every failure becomes `{ error: { status, code, message, hint? } }` through
  `AppError` subclasses, so the web app has one way to show errors and can offer the fix (`hint`).
- **Safe by default.** Every `/api` route sits behind the access gate. Mutations need the CSRF marker
  header. Project names are validated, paths are URL-encoded, and large blobs are streamed with caps.
- **Tunnel-aware, not tunnel-dependent.** `scripts/tunnel.ps1` hosts a private Dev Tunnel (GitHub sign-in
  enforced by Microsoft) that forwards to the local port and records its URL in `.data/tunnel.json`; the
  server only reads that file to print the link and QR code (`net/tunnel-state.ts` accepts nothing but an
  https `*.devtunnels.ms` origin). Fastify trusts `X-Forwarded-*` from loopback only (`TRUST_PROXY=loopback`),
  which makes the session cookie `Secure` and the login rate limit per client without letting LAN devices
  spoof either.
- **Configuration, not code.** The organization and default project come only from the environment or
  `.env`; there is no built-in fallback. Azure DevOps URLs are built in one place (`adoOrganizationUrl` and
  `adoProjectUrl` in `packages/shared/src/ado.ts`), used by the server's `AdoEndpoints` and `WebLinks` and
  by the web app. Rules both sides apply, such as the work item bookkeeping fields hidden from history, live
  there too, so they cannot drift apart.
- **Cache by volatility, not globally.** Each kind of slow-changing data has its own named window in
  `core/cache-policy.ts` (people and profile pictures hours, projects and process metadata half an hour,
  tags ten minutes, pipeline definitions seconds, a run's log list five seconds). Services get a `CacheFactory`
  and create the caches they need; work items, pull requests, runs, log contents and comments have no policy
  and are always fetched live. Every
  cache key is prefixed by `CredentialScope` (stable tenant and object id of the signed-in principal, or the
  credential itself when that cannot be proven; reset when Azure DevOps rejects the credential), so cached data
  never crosses accounts. Loads are coalesced, failures are never kept, and writes that change cached data
  invalidate the matching entry (a tag edit drops that project's tag suggestions). Profile pictures have a
  byte-bounded `AvatarCache` behind the media allow-list, with ETag revalidation in the browser.
- **Measured, privately.** `FetchAdoHttp` reports each logical call (with its HTTP attempt count) to a
  `TrafficRecorder`; the file implementation keeps only keyed fingerprints and coarse categories in
  `DATA_DIR/traffic`, so repeated identical answers can be found without storing what they were.
- **Mentions are converted once, on the server.** Azure DevOps only acts on its native `@<identity-guid>`
  mentions. `packages/shared/src/mentions.ts` holds the one set of rules for which `@alias` counts as a
  mention (not in code, links, URLs or e-mail addresses; a single linear scan, so a long comment stays
  cheap). The composer uses it to show what will be mentioned; `PullRequestService` uses it to convert new
  threads, line comments and replies just before they are sent, then checks the comment limit on the
  converted text. Aliases come from `MENTION_ALIASES` and only the current organization's entries are loaded.
- **Directory is a separate source.** The org chart for "Assign to" comes from Microsoft Graph through
  `core/graph/graph-client.ts` (fixed `https://graph.microsoft.com/v1.0/` origin, throttling and token refresh)
  with its own Azure CLI token and `CredentialScope`, so Graph and Azure DevOps credentials never mix.
  `DirectoryService` walks reports breadth-first with limits and cycle detection, and saves complete results
  under the `orgChart` policy. It is not recorded in the Azure DevOps traffic history.
- **Cheap and fast.** Expensive fan-outs (snippets, linked work items) run with bounded concurrency; diffs of enormous files
  are skipped rather than blocking the event loop.

## Shared contract (`packages/shared/src`)

TypeScript interfaces for every response and zod schemas for every request/query string. The server
parses input with the schemas; the web app uses the same inferred types to build requests. If the shape
of an endpoint changes, both sides stop compiling until they agree.

## Web (`packages/web/src`)

```
app/        providers (theme, project, data cache), router, shell, tab bar, boot and login flow
api/        fetch client, query client, pagination hooks, identity/meta hooks
design/     tokens.css (colour, type, spacing, motion) and base.css
ui/         domain-free kit: lists, tabs, sheets, fields, diff / log / code / markdown views
components/ shared pieces that know about ADO concepts
features/   home, workitems, pullrequests, repos, pipelines, search, settings, auth
lib/        pure helpers (formatting, sanitising, log parsing, URL state, route builders)
```

Rules that keep it maintainable (full list in [packages/web/GUIDE.md](../packages/web/GUIDE.md)):

- Dependencies point one way: `features → components → ui → lib`. Features only import each other's
  public exports from `features/<x>/index.tsx`.
- Server state lives in TanStack Query, with a fresh cache per project; UI state that should survive reload
  (tab, filters, search text) lives in the URL. Choices remembered on the device go through `lib/storage.ts`,
  whose keys are scoped by organization (project) and by organization and project (team, recent searches).
- Every screen handles loading, empty, error and content, through `QueryView` or the equivalent states.
- Screens are lazy-loaded route chunks; Markdown and syntax highlighting load on demand.
- Untrusted HTML is only rendered through `Html` (DOMPurify) or `Markdown` (sanitised); never raw.
- Styling is CSS Modules over design tokens, dark by default with a light theme and auto mode.

## Testing

`npm test` runs Vitest in two projects: `node` (shared + server) and `web` (jsdom). The server tests cover
mapping, query building, auth/session logic, the HTTP client and token providers, and whole-app behaviour
through `app.inject` with a fake Azure DevOps. The web tests cover formatting, parsing, URL building and key
components. `scripts/smoke.mjs` exercises a running server against real Azure DevOps using GET requests only.

## What is deliberately not here

- No database: the only state on disk is `.data/` (access code and session signing key).
- No service worker: browsers only allow those on HTTPS or localhost, so the app is a home-screen web app
  (manifest and iOS meta tags) rather than an offline PWA.
- No multi-user support: it is a personal tool and uses one Azure identity.
