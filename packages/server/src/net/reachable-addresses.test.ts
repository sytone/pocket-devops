import { describe, expect, it } from 'vitest';
import type { NetworkInterfaceInfo } from 'node:os';
import { reachableAddresses } from './reachable-addresses';

const nic = (address: string, overrides: Record<string, unknown> = {}): NetworkInterfaceInfo =>
  ({
    address,
    netmask: '255.255.255.0',
    family: 'IPv4',
    mac: '00:00:00:00:00:00',
    internal: false,
    cidr: `${address}/24`,
    ...overrides,
  }) as NetworkInterfaceInfo;

describe('reachableAddresses', () => {
  it('puts real LAN adapters before Tailscale and virtual adapters', () => {
    const result = reachableAddresses({
      'vEthernet (WSL)': [nic('172.28.0.1')],
      Tailscale: [nic('100.101.102.103')],
      'Wi-Fi': [nic('192.168.1.20')],
    });
    expect(result.map((a) => [a.address, a.kind])).toEqual([
      ['192.168.1.20', 'lan'],
      ['100.101.102.103', 'tailscale'],
      ['172.28.0.1', 'virtual'],
    ]);
  });

  it('skips loopback, link-local and IPv6', () => {
    const result = reachableAddresses({
      lo: [nic('127.0.0.1', { internal: true })],
      Ethernet: [nic('169.254.10.10'), nic('fe80::1', { family: 'IPv6' }), nic('10.0.0.5')],
    });
    expect(result.map((a) => a.address)).toEqual(['10.0.0.5']);
  });

  it('prefers private ranges within the same kind', () => {
    const result = reachableAddresses({ A: [nic('203.0.113.7')], B: [nic('192.168.0.9')] });
    expect(result[0]?.address).toBe('192.168.0.9');
  });

  it('handles an empty or partial interface table', () => {
    expect(reachableAddresses({})).toEqual([]);
    expect(reachableAddresses({ Ethernet: undefined })).toEqual([]);
  });
});
