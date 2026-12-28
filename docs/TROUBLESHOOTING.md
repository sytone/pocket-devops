# Troubleshooting

## The server stops with "Invalid configuration"

The message names each setting at fault. `ADO_ORG` and `ADO_PROJECT` are required and have no default:
copy `.env.example` to `.env` in the repository root and fill them in. `ADO_ORG` is the organization's
name as it appears in `https://dev.azure.com/<organization>`, not the full URL; `ADO_PROJECT` is a project
name, not a path. `scripts\start.ps1` checks both before starting.

## The page says the Azure DevOps sign-in is needed

The server gets its token from the Azure CLI. On the PC:

```powershell
az login
az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798
```

The second command should print a token. Then tap **Check again** in Settings > Connection (the server
re-asks the CLI; no restart needed). If your organization requires a specific tenant, use
`az login --tenant <tenant-id>`.

`az` not found? Set `AZ_COMMAND` in `.env` to the full path, for example
`C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd`.

## The phone cannot open the address

1. Same Wi-Fi? Guest networks and some routers isolate devices from each other ("client isolation").
2. Windows Firewall: run `scripts\allow-firewall.ps1` once. It opens the port for **Private** networks only.
   If Windows marks your Wi-Fi as **Public**, switch it to Private (Settings > Network & internet > Wi-Fi >
   your network > Network profile type).
3. The server must listen on all adapters: `HOST=0.0.0.0` (the default). `HOST=127.0.0.1` makes it PC-only.
4. Several addresses are printed? Use the first. Entries marked "virtual adapter" (WSL, Hyper-V, Docker,
   VPN) are not reachable from a phone.
5. Check from the PC: `node scripts\smoke.mjs`.

From outside the house, use the private Dev Tunnel (`scripts\tunnel.ps1`, see the README) or install
Tailscale on the PC and the phone. Do not forward the port on your router.

## The Dev Tunnel does not work

- **"Not signed in" / the script shows a code:** open `https://github.com/login/device`, enter the code
  and approve with your GitHub account. The code expires after about 15 minutes; run
  `scripts\tunnel.ps1 -Login` for a new one.
- **The phone shows a Microsoft/GitHub sign-in and then "access denied":** the phone must sign in with the
  same GitHub account that signed in on the PC (`scripts\tunnel.ps1 -Status` shows it). To switch accounts
  run `scripts\tunnel.ps1 -Login`, or `-Remove` and start again.
- **The URL does not load at all:** the tunnel is only up while the PC is on and `scripts\tunnel.ps1` has
  hosted it. Check with `scripts\tunnel.ps1 -Status`, restart with `scripts\tunnel.ps1`, and read
  `.data\tunnel.log`.
- **The app asks for the access code:** that is the second lock; scan the QR code from
  `npm run connect`, which signs in automatically.
- **`devtunnel` is not found:** `winget install Microsoft.devtunnel`, then open a new terminal.
- **Start over:** `scripts\tunnel.ps1 -Remove`, then `scripts\tunnel.ps1`.

## It asks for the access code again

- The code changed (`ACCESS_CODE` edited, or `.data/access-code` deleted), which signs everyone out.
- Cookies were cleared, or you used Private Browsing. Run `npm run connect` and scan the QR code.
- Forgot it? `npm run connect` prints it. It is also in `.data/access-code`.

## `az`, `npm` or `node` fail with certificate or proxy errors

A local debugging proxy (for example mitmproxy) exported through `HTTP_PROXY`, `HTTPS_PROXY`,
`REQUESTS_CA_BUNDLE`, `SSL_CERT_FILE` or `NODE_EXTRA_CA_CERTS` breaks TLS for these tools. `scripts\start.ps1`
clears them automatically when they point at `127.0.0.1`. In your own shell:

```powershell
'HTTP_PROXY','HTTPS_PROXY','http_proxy','https_proxy','ALL_PROXY','REQUESTS_CA_BUNDLE','SSL_CERT_FILE','CURL_CA_BUNDLE','NODE_EXTRA_CA_CERTS' |
  ForEach-Object { Remove-Item "env:$_" -ErrorAction SilentlyContinue }
```

A genuine corporate proxy should be left alone; pass `-KeepProxy` to `start.ps1`.

## Port already in use

Another copy is running (`scripts\stop.ps1`) or something else owns the port. Set `PORT` in `.env`, run
`scripts\allow-firewall.ps1 -Port <new port>`, and start again.

## The web app says it has not been built

Run `npm run build` (or `scripts\start.ps1 -Rebuild`). During development use `npm run dev` and open
port 5173 instead.

## Where are the logs?

`scripts\start.ps1` writes to `.data\server.log` and `.data\server.err.log`. Run `npm start` in a terminal to
watch them live. Set `LOG_LEVEL=debug` for more detail. Access codes are never written to the log.

## A screen shows an error from Azure DevOps

The message and hint come straight from the service. Common ones:

- **403 / forbidden**: your account lacks permission in that project; the app cannot grant it.
- **404 / not found**: the item was deleted, or you are in a different project than the link points to.
  Check the project in Settings.
- **409 / conflict**: someone changed the item first; pull to refresh and retry.
- **429 / rate limited**: wait a minute; Azure DevOps throttles bursts.
