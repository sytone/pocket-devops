import qrcode from 'qrcode-terminal';
import { reachableAddresses, type HostAddress } from './reachable-addresses';

export interface AccessInfo {
  code: string;
  localUrl: string;
  phoneUrls: (HostAddress & { url: string })[];
  /** Private Dev Tunnel address, reachable from anywhere by the signed-in GitHub account. */
  tunnelUrl?: string;
  /** Signs a phone in when opened (also what the QR code encodes). */
  magicLink?: string;
}

interface Listener {
  host: string;
  port: number;
}

export function buildAccessInfo(
  { host, port }: Listener,
  code: string,
  interfaces: Parameters<typeof reachableAddresses>[0],
  tunnelUrl?: string,
): AccessInfo {
  const localUrl = `http://localhost:${port}`;
  // A server bound to one address is only reachable there; 0.0.0.0 is reachable on every adapter.
  const phoneUrls =
    host === '0.0.0.0'
      ? reachableAddresses(interfaces).map((a) => ({ ...a, url: `http://${a.address}:${port}` }))
      : host === '127.0.0.1' || host === 'localhost'
        ? []
        : [
            {
              name: 'bound address',
              address: host,
              kind: 'lan' as const,
              url: `http://${host}:${port}`,
            },
          ];

  // The tunnel works away from home, so its link is the one worth scanning when it is up.
  const best = tunnelUrl ?? phoneUrls[0]?.url;
  return {
    code,
    localUrl,
    phoneUrls,
    tunnelUrl,
    magicLink: best ? `${best}/login?code=${code}` : undefined,
  };
}

const KIND_NOTE = {
  lan: '',
  tailscale: '  (Tailscale: works away from home)',
  virtual: '  (virtual adapter, probably not reachable from a phone)',
};

export function printAccessInfo(info: AccessInfo, log: (line: string) => void = console.log): void {
  log(`  On this PC   : ${info.localUrl}`);
  if (info.phoneUrls.length === 0 && !info.tunnelUrl) {
    log('  On the phone : not reachable (the server is bound to this PC only; set HOST=0.0.0.0)');
  }
  info.phoneUrls.forEach((entry, index) => {
    log(
      `  ${index === 0 ? 'On the phone ' : '             '}: ${entry.url}${KIND_NOTE[entry.kind]}`,
    );
  });
  if (info.tunnelUrl) {
    log(`  Anywhere     : ${info.tunnelUrl}  (private Dev Tunnel: sign in with GitHub first)`);
  }
  log(`  Access code  : ${info.code}`);

  if (info.magicLink) {
    log(
      info.tunnelUrl
        ? '\nScan with the phone camera (GitHub sign-in, then the app opens already signed in):'
        : '\nScan with the phone camera to open the app already signed in:',
    );
    qrcode.generate(info.magicLink, { small: true }, (qr: string) => log(qr));
  }
}
