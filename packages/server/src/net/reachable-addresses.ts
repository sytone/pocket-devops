import type { NetworkInterfaceInfo } from 'node:os';

export type AddressKind = 'lan' | 'tailscale' | 'virtual';

export interface HostAddress {
  name: string;
  address: string;
  kind: AddressKind;
}

type Interfaces = Record<string, readonly NetworkInterfaceInfo[] | undefined>;

// Adapters created by VMs, containers and WSL: reachable from the PC, almost never from a phone.
const VIRTUAL_ADAPTER =
  /vethernet|wsl|hyper-v|virtualbox|vmware|vmnet|docker|podman|loopback|vpn|bluetooth/i;
const TAILSCALE_ADAPTER = /tailscale/i;

const isPrivateLan = (address: string): boolean =>
  /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address);

const isCgnat = (address: string): boolean =>
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(address);

const RANK: Record<AddressKind, number> = { lan: 0, tailscale: 1, virtual: 2 };

/**
 * IPv4 addresses another device might use to reach this PC, best candidate first:
 * real LAN adapters, then Tailscale, then virtual adapters (kept so nothing is hidden).
 */
export function reachableAddresses(interfaces: Interfaces): HostAddress[] {
  const found: HostAddress[] = [];

  for (const [name, infos] of Object.entries(interfaces)) {
    for (const info of infos ?? []) {
      if (info.family !== 'IPv4' || info.internal || info.address.startsWith('169.254.')) continue;
      let kind: AddressKind = 'lan';
      if (TAILSCALE_ADAPTER.test(name) || (isCgnat(info.address) && !isPrivateLan(info.address)))
        kind = 'tailscale';
      else if (VIRTUAL_ADAPTER.test(name)) kind = 'virtual';
      found.push({ name, address: info.address, kind });
    }
  }

  return found.sort(
    (a, b) =>
      RANK[a.kind] - RANK[b.kind] ||
      Number(isPrivateLan(b.address)) - Number(isPrivateLan(a.address)) ||
      a.name.localeCompare(b.name),
  );
}
