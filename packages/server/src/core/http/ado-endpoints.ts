import { ADO_HOST, adoOrganizationUrl, adoProjectUrl } from '@pocket/shared';

const trimSlashes = (value: string): string => value.replace(/^\/+/, '');

/** Builds Azure DevOps service URLs for one organisation. */
export class AdoEndpoints {
  readonly orgBase: string;

  constructor(readonly organization: string) {
    this.orgBase = adoOrganizationUrl(organization);
  }

  /** Organisation-level API, e.g. `_apis/projects`. */
  org(path: string): string {
    return `${this.orgBase}/${trimSlashes(path)}`;
  }

  /** Project-level API, e.g. `_apis/git/repositories`. */
  project(project: string, path: string): string {
    return `${adoProjectUrl(this.organization, project)}/${trimSlashes(path)}`;
  }

  /** Identity service (vssps). */
  identity(path: string): string {
    return `https://vssps.${ADO_HOST}/${encodeURIComponent(this.organization)}/${trimSlashes(path)}`;
  }

  /** Search service (almsearch). */
  search(project: string, path: string): string {
    return `https://almsearch.${ADO_HOST}/${encodeURIComponent(this.organization)}/${encodeURIComponent(project)}/_apis/search/${trimSlashes(path)}`;
  }

  /**
   * Whether the media proxy may fetch this URL with our credentials. Restricting hosts and
   * paths stops the proxy being used to leak the token to arbitrary servers.
   */
  isTrustedMediaUrl(raw: string): boolean {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return false;
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;

    const host = url.hostname.toLowerCase();
    const org = this.organization.toLowerCase();
    const path = url.pathname.toLowerCase();

    if (host === ADO_HOST) return path.startsWith(`/${org}/`) && path.includes('/_apis/');
    if (host === `${org}.visualstudio.com`)
      return path.startsWith('/_apis/') || path.includes('/_apis/');
    if (host === `vssps.${ADO_HOST}`)
      return path.startsWith(`/${org}/`) && path.includes('/_apis/');
    return false;
  }
}
