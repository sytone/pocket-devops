# Pocket DevOps

A phone-first web app for Azure DevOps that runs on your own PC. It talks to Azure DevOps as **you**: each
person runs their own instance with their own Azure CLI sign-in (or their own PAT), so it sees exactly what
that account can see in Azure DevOps, and there is no shared service identity. The server calls Azure DevOps
and, only if you turn on the optional org chart (`DIRECTORY_ROOT`), Microsoft Graph; the pages and data it serves go to your phone over your local network or, if you choose to use it,
the private Dev Tunnel described below, which relays that traffic through Microsoft's tunnel service.

Each instance is pointed at one Azure DevOps organization and opens on a project you choose in `.env`;
any other project in that organization is one tap away in **Settings**. Nothing about a particular
organization is built in, so a team can share the code while every member runs their own copy.

## What you get

| Area           | What you can do                                                                                                                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**       | Morning dashboard: your assigned work, pull requests waiting for your review, your open pull requests, failed and recent runs, and a banner if the Azure sign-in needs attention.                                    |
| **Work items** | My work, the current sprint, saved queries and the backlog. Full detail with fields, description, discussion, links, history and attachments. Edit, comment, change state, assign, create.                           |
| **Code**       | Pull requests: overview, files with diffs, comment threads, commits and policy checks; vote, comment, complete or abandon. Repositories: browse files, highlighted file viewer, commits, branches, tags and compare. |
| **Pipelines**  | Recent runs and pipeline definitions. A run shows its stages, jobs and tasks, full logs, changes, test results and artifacts. Run, cancel and retry.                                                                 |
| **Search**     | Work items, code and pull requests. Type a number to jump straight to that item.                                                                                                                                     |

The interface is designed for a phone: bottom tab bar, large touch targets, bottom sheets for pickers,
pull to refresh, dark and light themes, and every screen has loading, empty and error states.

On an active pull request (including a draft), open **Overview** and tap **Edit** or **Add** beside
**Description**. Edit the Markdown (up to 4,000 characters), or empty the field to clear it, then tap
**Save**. Azure DevOps checks your permissions. If the description has changed, copy your draft before
reopening the editor. The server checks just before saving, but the check and update are not atomic.

## Quick start

You need Node.js 22 or newer and the Azure CLI signed in (`az login`) with an account that can read your
Azure DevOps organization.

```powershell
git clone <this repo> ; cd pocket-devops
Copy-Item .env.example .env
notepad .env          # set ADO_ORG (e.g. contoso) and ADO_PROJECT (e.g. Fabrikam Web)
scripts\start.ps1
```

The server refuses to start until `ADO_ORG` and `ADO_PROJECT` are set, and says which one is missing.

`start.ps1` installs dependencies and builds the first time, starts the server in the background and
prints the phone URL, an access code and a QR code. Then:

1. **Allow the phone through the firewall (once):** `scripts\allow-firewall.ps1`
2. **Scan the QR code** with the phone camera. It opens the app already signed in.
   Or open the printed `http://<pc-address>:4747` and type the access code.
3. **Add it to the home screen** (Share, then Add to Home Screen) for a full-screen app.

Your phone and PC must be on the same network for this. To use it from anywhere, see
[Use it from anywhere](#use-it-from-anywhere-private-dev-tunnel).

Useful commands:

| Command                         | Purpose                                                                 |
| ------------------------------- | ----------------------------------------------------------------------- |
| `scripts\start.ps1`             | Start in the background and show how to connect.                        |
| `scripts\stop.ps1`              | Stop the background server.                                             |
| `scripts\tunnel.ps1`            | Expose the app privately through a Dev Tunnel (GitHub sign-in).         |
| `scripts\tunnel.ps1 -Stop`      | Stop the tunnel (`-Status` to check it, `-Remove` to delete it).        |
| `npm run connect`               | Show the URLs, access code and QR code again without starting anything. |
| `scripts\allow-firewall.ps1`    | Allow phone access on Private networks (add `-Remove` to undo).         |
| `scripts\install-autostart.ps1` | Optional: start at Windows sign-in (`-WithTunnel` adds the tunnel).     |
| `node scripts\smoke.mjs`        | Read-only health check of a running server.                             |

## Deploy independently of the checkout (Windows)

Use PowerShell 7.4+, Git and the quick-start prerequisites. Run this manually from a **reviewed,
clean `main`** in a fresh shell without app environment overrides. If `origin` exists, its live
`main` must be reachable and match `HEAD`. Nothing pulls, pushes, schedules or watches for updates.

For a new instance, create a private settings file from `.env.example` and fill in the organization
and project. Leave `DATA_DIR` and `WEB_DIR` commented out. Choose an unused absolute path under an
existing trusted local directory outside the checkout. Use `-WhatIf` to preview any command.

```powershell
# First install only
pwsh -NoProfile -File .\scripts\deploy.ps1 -InstallDir C:\Apps\Pocket -SettingsFile C:\Private\pocket.env

# Every update
pwsh -NoProfile -File .\scripts\deploy.ps1 -InstallDir C:\Apps\Pocket
```

`C:\Apps\Pocket` holds the app, `RELEASE` (the full commit) and the private `.env`. Only edit `.env`
there. `C:\Apps\Pocket-data` holds the access code, session key, traffic history, tunnel files, PIDs
and logs. Keep both private and backed up. Run start, stop, tunnel and connection commands **from the
installation**. You can move or delete the checkout after deployment. A hosted tunnel runs from the
data directory so it can stay up through app updates; deployment never creates or changes a tunnel.

The script exports `git archive`, runs `npm ci`, `npm run check` and `npm run build` in a private
sibling staging folder, and removes npm workspace junctions. It stops only a verified installed
server, swaps folders, checks the page, session endpoint and listener ownership, then removes only
the unchanged retired release. Close shells or tools holding the install open. Each swap or recovery
rename retries Windows access or sharing locks for about eight seconds. On failure the script restores
the previous app and restarts it if it was running. Retry a failed first install with the same command;
its private state is retained.

**Adopting an older archive install:** stop the old server and tunnel host first. Back up the private
`.env` and complete data directory, verify the backup, then move the data to the unused `Pocket-data`
sibling, preserving private permissions. Set `DATA_DIR=C:\Apps\Pocket-data` in the installed `.env`.
Do not use a checkout as the target. Run the update command once with `-AdoptExisting`. Verify the
app and existing private tunnel before manually retiring `Pocket.previous`; unlink any old npm
junctions without following them. On failure the old app can use the same migrated data and settings.

**Interrupted deployment:** the script refuses existing `.staging` or `.previous` siblings. Do not
delete them blindly. Stop only the verified app, release locks and inspect `RELEASE`, `.env` and
the data backup. If the swap did not finish, set aside the failed install, rename the verified
`.previous` back to the install path and run its `scripts\start.ps1 -Quiet`. Keep the data sibling
in place. Review leftover folders for unique files and links before removing them.

## Use it from anywhere (private Dev Tunnel)

[Microsoft Dev Tunnels](https://learn.microsoft.com/azure/developer/dev-tunnels/overview) give the app an
`https://…devtunnels.ms` address that works on mobile data or any Wi-Fi, with no router changes and no
open port. The tunnel is **private**: Microsoft asks the visitor to sign in with GitHub, and only the
GitHub account that created the tunnel is let through. Anonymous access is never switched on.

One-time setup (the `devtunnel` CLI is installed with `winget install Microsoft.devtunnel`):

```powershell
scripts\tunnel.ps1
```

1. The first run shows a code and `https://github.com/login/device`. Open it and approve with **your
   GitHub account**. The sign-in is remembered by the CLI.
2. The script starts the app if it is not running, creates the private tunnel, hosts it in the background
   and prints the tunnel URL, the access code and a QR code.
3. On the phone, scan the QR code (or open the URL). Sign in to GitHub when asked, then the app opens
   already signed in. Add it to the home screen for a full-screen app.

After that, `scripts\tunnel.ps1` simply brings the same tunnel back up (for example after a reboot), and
`scripts\tunnel.ps1 -Stop` takes it offline. `scripts\install-autostart.ps1 -WithTunnel` does it at every
Windows sign-in. `scripts\tunnel.ps1 -Status` shows the GitHub account in use and the URL.

Two checks guard every request, so a leaked link alone is not enough: the visitor must be signed in to
your GitHub account (Dev Tunnels), and must know the app's access code. To use the tunnel and nothing
else, put `HOST=127.0.0.1` in `.env` and restart. The LAN address and the firewall rule are then not needed.
The PC must be on and signed in for the tunnel to work.

## Security model

- The server calls Azure DevOps, and Microsoft Graph only when the opt-in org chart (`DIRECTORY_ROOT`) is
  on, with the token of the person running it (`az account get-access-token`, or `ADO_PAT` for Azure
  DevOps). It never stores it. Do not run one instance for several people: everyone who opens it acts
  as the account that started it.
- A browser must present the 12-character **access code** once (shown by `npm run connect`, stored in
  `.data/access-code`). It then holds an HttpOnly, SameSite=Strict session cookie (also `Secure` over the
  tunnel). Mutating requests also need a custom header, which blocks cross-site form posts.
- Login attempts are rate limited per client address. Changing the code (`ACCESS_CODE` or deleting
  `.data/access-code`) signs every phone out.
- Over the Dev Tunnel, traffic is HTTPS and only your signed-in GitHub account can reach the app, which
  then still asks for the access code. The server trusts `X-Forwarded-*` headers only from a tunnel or
  proxy on this PC (`TRUST_PROXY=loopback`), so other devices cannot fake a client address.
- Traffic on your LAN is plain HTTP. Use it on a network you trust, or use the tunnel. Do not forward the
  port on your router.
- Content from Azure DevOps (work item HTML, markdown, file contents) is sanitised before display, and
  a strict Content-Security-Policy is sent with every response.

## Configuration

All settings come from environment variables, or from `.env` in the app root (git-ignored in a checkout)
(real environment variables win). `.env.example` lists every setting with a description.

| Setting                             | Required | Purpose                                                                                                                                                                                                                       |
| ----------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ADO_ORG`                           | Yes      | Organization name, as in `https://dev.azure.com/<organization>` (not the URL).                                                                                                                                                |
| `ADO_PROJECT`                       | Yes      | The project the app opens on. Others can be picked in Settings.                                                                                                                                                               |
| `HOST`, `PORT`                      | No       | Bind address and port (`0.0.0.0`, `4747`). The dev proxy and scripts read the same `PORT`.                                                                                                                                    |
| `ADO_PAT`                           | No       | Use a personal access token instead of the Azure CLI sign-in.                                                                                                                                                                 |
| `ACCESS_CODE`                       | No       | Fix the sign-in code instead of the generated one.                                                                                                                                                                            |
| `TRAFFIC_LOG`, `TRAFFIC_LOG_MAX_MB` | No       | Local traffic history (`on`, 20 MB). See [Caching and traffic history](#caching-and-traffic-history).                                                                                                                         |
| `MENTION_ALIASES`                   | No       | `organization/alias=identity-guid` entries for pull request mentions. See [Mentions in pull request comments](#mentions-in-pull-request-comments).                                                                            |
| `DIRECTORY_ROOT`                    | No       | Org chart suggested in "Assign to": `off` (default), `me`, or a manager's address or Entra object id. See [Org chart in Assign to](#org-chart-in-assign-to).                                                                  |
| `DATA_DIR`                          | No       | State directory, `.data` by default (relative paths start at the repository root). The server keeps the access code, session key and reads `tunnel.json` there; `start.ps1`/`tunnel.ps1` keep their PID files and logs there. |

Fallbacks for optional settings (port, data directory) live once in `packages/shared/defaults.json`. The
server, the Vite dev proxy and the scripts (through `scripts/settings.mjs`) all resolve settings the same way:
environment, then `.env`, then those defaults. Invalid values stop the server at startup with a message naming the setting. The browser remembers the
chosen project per organization, and the chosen team and recent searches per project, so pointing an
instance at a different organization never carries over stale selections.

### Mentions in pull request comments

Azure DevOps only treats its native `@<identity-guid>` syntax as a mention, which is impossible to type on a
phone. `MENTION_ALIASES` maps short names to identities for your organization, for example
`MENTION_ALIASES=contoso/helper=00000000-0000-0000-0000-000000000000` (several entries separated by commas or
spaces; entries for other organizations are ignored, so one settings file can serve several instances).
Restart the server after changing it; a malformed entry stops startup with its position (not its value).

- Writing `@helper` (any casing) in a new thread, line comment or reply sends `@<identity-guid>`. Everything
  else in the comment, including its thread status and file/line position, is sent unchanged.
- The composer shows **Mentioning @helper** for each alias that will be converted, and says when the names
  could not be loaded. Delivery of notifications is up to Azure DevOps.
- Only standalone mentions count: nothing inside code spans or fences, links or URLs, e-mail addresses
  (`me@helper.example`), longer names (`@helpers`) or escaped `\@helper`. Other `@names` stay plain text.
- Posted comments show known identities as `@helper`. Work item comments are not affected.
- To find an identity id, open a comment in Azure DevOps that already mentions the person or agent and copy
  the GUID from `@<...>` while editing it.

### Org chart in Assign to

"Assign to" (when editing or creating a work item) normally suggests you, the current assignee and the
project's default team. It can also suggest everyone under a person in Microsoft Entra ID, including their
reports' reports:

- **Settings → Assign to** chooses **Off**, **Me** or **A manager** (their email address or Entra object id,
  applied with **Apply**). The choice is kept in the browser per organization and account. `DIRECTORY_ROOT`
  sets the starting choice for an installation.
- In the picker, the org chart starts with the top person's direct reports; tap the count beside someone to
  show the people under them. Searching covers everyone in the chart, including collapsed branches.
- Someone who is also on the team is listed once, with the address Azure DevOps knows. People the directory
  lists without an address are shown but cannot be picked.
- The server reads the chart through Microsoft Graph (`/me` or `/users/{id}` and their `directReports`) with a
  separate Azure CLI token for Graph (`az account get-access-token --resource https://graph.microsoft.com`),
  even when `ADO_PAT` is set; Azure DevOps credentials are never sent to Graph. Your Azure CLI account needs
  permission to read users and their reports.
- The walk is bounded (2,000 people, 12 levels, 20 pages per manager, 4 managers at a time), skips cycles,
  and follows Graph's throttling delays. If part of it could not be read, the picker says the chart may be
  incomplete and offers **Reload**; the team and typed email addresses keep working if the directory fails.
- Being in the org chart grants nothing: Azure DevOps still decides who can be assigned when you save.

## Caching and traffic history

The server remembers Azure DevOps data in memory for a window that matches how often it really changes,
instead of one cache for everything. Each window is a named policy in
`packages/server/src/core/cache-policy.ts`:

| Data                                           | Kept for   | Notes                                                    |
| ---------------------------------------------- | ---------- | -------------------------------------------------------- |
| Your profile, team members                     | 6 hours    | Per signed-in account                                    |
| Org chart (Assign to)                          | 6 hours    | Per Graph sign-in and top person; partial reads not kept |
| Profile pictures                               | 24 hours   | Up to 16 MB in memory, 256 KB each; browsers revalidate  |
| Projects, teams, work item types/areas/sprints | 30 minutes |                                                          |
| Tag suggestions                                | 10 minutes | Dropped for a project as soon as a tag is saved there    |
| Which repository a pull request is in          | 12 hours   | Never changes                                            |
| Repository list                                | 2 minutes  |                                                          |
| Pipeline definitions (with latest run state)   | 30 seconds |                                                          |
| List of a run's logs                           | 5 seconds  | Reused within one log view only                          |

Work items, pull requests, votes, runs, log contents, comments and anything you change are never cached
(the list of a run's logs, above, is only reused for 5 seconds while one log view loads). Cached
data belongs to the account that loaded it: if `az login` switches account, or Azure DevOps rejects the
credential, nothing earlier is reused. Failed calls are never cached, and simultaneous requests for the same
thing share one call. **Settings → Connection → Refresh saved details** forgets everything at once (so does
restarting the server). Profile pictures are sent with an ETag and `no-cache`, so the browser keeps them
but checks each time; the server answers that check from memory without calling Azure DevOps.

### Traffic history

To see which calls repeat and whether their answers ever change, the server keeps a local history in
`DATA_DIR/traffic` (on by default; `TRAFFIC_LOG=off` disables it). Each line records the time, the outcome
(answer, failure or cache hit), a coarse category such as `ado:wit/workitems`, the HTTP attempts sent
including retries, status, size, duration, and two opaque fingerprints: one of the request (method, URL with
query, body and requested format) and one of the answer. Fingerprints are keyed with a random secret kept
beside the log, so they are stable across restarts but reveal nothing elsewhere. URLs, ids, names, content,
headers and credentials are never written. The history rotates over four files within `TRAFFIC_LOG_MAX_MB`
(20 MB by default) and stays on this PC; `server.log` is a separate file and is not used.

```powershell
npm run traffic                 # summary: calls per category, cache reuses, most repeated requests
npm run traffic -- --top 50     # longer list of repeated requests
npm run traffic -- --json       # machine-readable, includes "recording": true|false
```

The report separates real Azure DevOps traffic (logical calls, HTTP attempts, failures, bytes, profile
picture hits) from reuses of the server's policy caches, which may stand in for several calls and are not
counted as saved requests. Failures, sign-in pages and unreadable answers are never treated as stable
answers, and calls that failed before anything was sent (for example while signed out) are listed apart. A
request is only called unchanged after at least two identical answers; one observation proves nothing.
Lines still buffered when the process is killed (up to 5 seconds) are lost; a normal shutdown writes them.

## Run your own instance or publish a copy

The repository contains no organization, project, account or private package feed: everything specific to
you lives in `.env` and `.data/`, which are git-ignored. To run it for another team, clone it, create
`.env` from `.env.example` and run `scripts\start.ps1`. Dependencies install from the public npm registry
(`package-lock.json` pins versions and integrity hashes); if your company mirrors npm, point npm at the
mirror in your user `.npmrc` rather than in the repository.

To publish your copy without its history (old commits may carry names, e-mail addresses or settings), start
a fresh repository from a clean export of the current tree:

```powershell
git status --short                       # must be empty: commit or discard local changes first
git archive --format=zip -o ..\pocket-devops.zip 'HEAD^{tree}'   # a tree, so no commit id is embedded
# unzip into a new folder, then: git init; git add .; git commit -m "Initial import"
```

`git archive` includes only tracked files, so `.env`, `.data/` (access code, session secret, tunnel state,
logs), `node_modules/` and build output are left out. Before pushing, search the export for anything
private, for example `git grep -n -i <your-org>`.

## Development

```powershell
npm install
npm run dev          # API on :4747 with reload, web on :5173 with hot reload (proxied to the API)
npm run check        # typecheck + lint + tests
npm run build        # production build of web and server
pwsh -NoProfile -File .\scripts\test-deploy.ps1  # Windows deployment and rollback, disposable fixture
```

Open `http://localhost:5173` while developing. Architecture, folder layout and conventions are in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); the web conventions are in
[packages/web/GUIDE.md](packages/web/GUIDE.md). Problems with `az`, the firewall or a proxy are covered in
[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## Known limits

- Reading has been verified against a live Azure DevOps project. The write actions (edit and create
  work items, edit PR descriptions, comment, vote, complete or abandon, run, cancel, retry) are covered
  by tests but have not been exercised against live data, so try them on something unimportant first.
- Pull request checks are read-only, and completing a pull request uses Azure DevOps' default merge message.
- Images hosted outside Azure DevOps (status badges in bot comments) appear as links, because the page
  only loads images from this app and Azure DevOps (through the authenticated media proxy).
- Artifacts are downloaded through the PC, so very large ones (some are tens of GB) ask for confirmation first.

## Repository layout

```
packages/
  shared/   Request and response types plus zod schemas, shared by server and web
  server/   Fastify gateway: auth, Azure DevOps access, one module per area
  web/      React + Vite phone UI
scripts/    deploy, start, stop, tunnel, firewall, autostart and smoke test
docs/       Architecture and troubleshooting
```
