import { describe, expect, it } from 'vitest';
import type { NetworkInterfaceInfo } from 'node:os';
import { buildAccessInfo, printAccessInfo, type AccessInfo } from './access-info';

const wifi: NetworkInterfaceInfo = {
  address: '192.168.1.20',
  netmask: '255.255.255.0',
  family: 'IPv4',
  mac: '00:00:00:00:00:00',
  internal: false,
  cidr: '192.168.1.20/24',
};

describe('buildAccessInfo', () => {
  it('offers every reachable address and a magic link for the best one', () => {
    const info = buildAccessInfo({ host: '0.0.0.0', port: 4747 }, 'ABCD-EFGH-JKMN', {
      'Wi-Fi': [wifi],
    });
    expect(info.localUrl).toBe('http://localhost:4747');
    expect(info.phoneUrls.map((u) => u.url)).toEqual(['http://192.168.1.20:4747']);
    expect(info.magicLink).toBe('http://192.168.1.20:4747/login?code=ABCD-EFGH-JKMN');
  });

  it('has no phone address when bound to loopback only', () => {
    const info = buildAccessInfo({ host: '127.0.0.1', port: 4747 }, 'ABCD-EFGH-JKMN', {
      'Wi-Fi': [wifi],
    });
    expect(info.phoneUrls).toEqual([]);
    expect(info.magicLink).toBeUndefined();
  });

  it('uses the explicit address when bound to one', () => {
    const info = buildAccessInfo({ host: '192.168.1.20', port: 80 }, 'X', {});
    expect(info.phoneUrls[0]?.url).toBe('http://192.168.1.20:80');
  });

  it('prefers the Dev Tunnel for the magic link and works with a loopback-only server', () => {
    const tunnel = 'https://abc-4747.uks1.devtunnels.ms';
    const lan = buildAccessInfo(
      { host: '0.0.0.0', port: 4747 },
      'CODE',
      { 'Wi-Fi': [wifi] },
      tunnel,
    );
    expect(lan.tunnelUrl).toBe(tunnel);
    expect(lan.phoneUrls).toHaveLength(1);
    expect(lan.magicLink).toBe(`${tunnel}/login?code=CODE`);

    const tunnelOnly = buildAccessInfo({ host: '127.0.0.1', port: 4747 }, 'CODE', {}, tunnel);
    expect(tunnelOnly.phoneUrls).toEqual([]);
    expect(tunnelOnly.magicLink).toBe(`${tunnel}/login?code=CODE`);
  });
});

describe('printAccessInfo', () => {
  const lines = (info: AccessInfo): string[] => {
    const out: string[] = [];
    printAccessInfo(info, (line) => out.push(line));
    return out;
  };

  it('lists the tunnel, and does not call a tunnel-only server unreachable', () => {
    const tunnel = 'https://abc-4747.uks1.devtunnels.ms';
    const out = lines(buildAccessInfo({ host: '127.0.0.1', port: 4747 }, 'CODE', {}, tunnel));
    expect(out.some((l) => l.includes(`Anywhere     : ${tunnel}`))).toBe(true);
    expect(out.some((l) => l.includes('not reachable'))).toBe(false);
  });

  it('says so when nothing but this PC can reach the server', () => {
    const out = lines(buildAccessInfo({ host: '127.0.0.1', port: 4747 }, 'CODE', {}));
    expect(out.some((l) => l.includes('not reachable'))).toBe(true);
  });
});
