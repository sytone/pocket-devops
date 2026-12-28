# Web client guide

Phone-first React app (Vite + TypeScript). It only talks to the local Fastify gateway (`/api/*`), never to Azure DevOps directly. Server contract types live in `@pocket/shared` and are the single source of truth for request and response shapes.

## Layout

```
src/
  app/          Providers (theme, project, data), router, app shell, tab bar, boot/login flow
  api/          fetch client (`client.ts`), query client, pagination hooks, meta hooks
  design/       tokens.css (colours, spacing, type, motion), base.css (reset + utilities)
  ui/           Domain-free component kit (buttons, lists, sheets, diff/log/code/markdown views)
  components/   Domain-aware pieces reused by several features (status badges, rows)
  features/     One folder per area: workitems, code, pipelines, search, home, settings, auth
  lib/          Pure helpers (format, html sanitising, log parsing, url state, line splitting)
  test/         Vitest setup
```

Dependency direction: `features → components → ui → lib/design`. `ui` never imports from `features`. A feature never imports another feature's internals; it may import its public exports (`features/<x>/index.tsx`).

## Feature contract

Each feature folder has an `index.tsx` that exports:

- `<name>Routes: RouteObject[]`: absolute paths (`/work`, `/work/:id`). Use `lazy` so each screen is its own chunk:
  `{ path: '/work', lazy: async () => ({ Component: (await import('./pages/WorkListPage')).default }) }`
- Optional reusable row components and hooks that other features (Home, Search) need.

Inside a feature: `pages/` (route screens), `components/`, `api.ts` (query/mutation hooks), and `*.module.css` next to each component.

## URL map (all features link to each other with these, never anything else)

| Path                                                                   | Screen                                                           | Owner                                                               |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| `/`                                                                    | Home dashboard                                                   | home                                                                |
| `/work` (`?view=mine\|sprint\|queries\|backlog`)                       | Work item lists                                                  | workitems                                                           |
| `/work/new` (`?type=&parent=`)                                         | Create work item                                                 | workitems                                                           |
| `/work/:id` (`?tab=details\|discussion\|links\|history\|files`)        | Work item detail                                                 | workitems                                                           |
| `/code` (`?tab=prs\|repos`)                                            | Pull requests and repositories                                   | pullrequests (repos tab renders `RepoList` from `@/features/repos`) |
| `/code/pr/:id` (`?tab=overview\|files\|comments\|commits\|checks`)     | Pull request detail (id is project-wide)                         | pullrequests                                                        |
| `/code/repos/:repo` (`?tab=files\|commits\|branches\|tags&ref=&path=`) | Repository browser; `:repo` is the repository name (URL-encoded) | repos                                                               |
| `/code/repos/:repo/file` (`?path=&ref=&line=`)                         | File viewer                                                      | repos                                                               |
| `/code/repos/:repo/commit/:commitId`                                   | Commit detail and diff                                           | repos                                                               |
| `/code/repos/:repo/compare` (`?base=&target=`)                         | Branch comparison                                                | repos                                                               |
| `/pipelines` (`?tab=runs\|pipelines`)                                  | Runs and pipeline definitions                                    | pipelines                                                           |
| `/pipelines/def/:id`                                                   | One pipeline: its runs, run it                                   | pipelines                                                           |
| `/pipelines/run/:id` (`?tab=summary\|stages\|changes\|tests\|files`)   | Run detail                                                       | pipelines                                                           |
| `/pipelines/run/:id/log/:logId`                                        | Full-screen log                                                  | pipelines                                                           |
| `/search` (`?q=&scope=code\|workitems\|prs`)                           | Search                                                           | search                                                              |
| `/settings`                                                            | Project, theme, sign out                                         | settings                                                            |

Public exports other features rely on (keep these names and shapes):

- workitems: `WorkItemRow({ item: WorkItemSummary })`, `useWorkItemList(query: WorkItemListQuery, options?: { enabled?: boolean })` (returns `useOffsetList` result), `WorkItemTypeIcon`.
- pullrequests: `PullRequestRow({ pr: PullRequestSummary })`, `usePullRequestList(query: PullRequestListQuery, options?: { enabled?: boolean })` (returns `useOffsetList` result).
- repos: `RepoList()` (searchable repository list, for the Code tab), `RepoRow({ repo: RepoSummary })`.
- pipelines: `RunRow({ run: RunSummary })`, `useRunList(query: RunListQuery, options?: { enabled?: boolean })` (returns `useTokenList` result), `RunStatusBadge({ status })`.

## Rules

- **Data**: TanStack Query. All requests go through `api.get/post/patch/put` from `@/api/client`. The active project header is added automatically. The query cache is rebuilt per project, so query keys do not need the project name. Use `useOffsetList` / `useTokenList` (`@/api/pagination`) for paged lists. Mutations invalidate the affected keys and report success or failure with `useToast()`.
- **Four states everywhere**: loading (skeleton), error (`ErrorState` with retry), empty (`EmptyState` with a next step), content. `QueryView` handles this.
- **URL is state**: tab, filters, search text and selected branch live in the query string (`useUrlParam`, `useOptionalUrlParam`), so reload, back and share all work.
- **Styling**: CSS Modules plus tokens from `design/tokens.css`. No hard-coded colours or sizes that exist as tokens. Never colour alone: pair colour with text or an icon. Tap targets >= 44px. Body text >= 16px for inputs (prevents iOS zoom). Sentence case copy. Errors say what happened and how to fix it.
- **Layout**: screens use `<Screen title back actions toolbar onRefresh floating>`. The page scrolls (window scroll), not an inner container. Bottom space is already handled via `--bottom-inset`.
- **Safety**: never `dangerouslySetInnerHTML` raw server or file content. Use `Html` (DOMPurify), `Markdown` (sanitised) or the highlighted `CodeBlock`/`DiffView`.
- **Accessibility**: real buttons and links, labels on icon-only buttons (`IconButton label`), `aria-live` for async results, visible focus.
- **Tests**: Vitest + Testing Library for logic and key components, colocated as `*.test.ts(x)`.

## Kit cheat sheet (`@/ui`)

`Screen`, `TopBar`, `Group` + `ListRow` + `Section` + `Field`/`FieldGrid`, `Tabs`, `Segmented`, `ChipRow`, `FilterChip`, `SearchField`, `TextField`/`TextAreaField`/`SelectField`/`Toggle`, `Button`/`IconButton`, `Badge`/`Dot`, `Avatar`/`AvatarStack`, `Sheet`, `PickerSheet`, `ConfirmSheet`, `Fab`, `LoadMore`, `RelativeTime`, `QueryView`, `ListSkeleton`/`Skeleton`/`Spinner`/`EmptyState`/`ErrorState`, `Html`, `Markdown`, `CodeBlock`, `DiffView`, `LogView`, `ToastProvider`/`useToast`.
