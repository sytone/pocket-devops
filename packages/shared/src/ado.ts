/** The Azure DevOps Services host. Organization and project names are always path-encoded under it. */
export const ADO_HOST = 'dev.azure.com';

/** `https://dev.azure.com/{organization}`: the root of the org's web UI and REST APIs. */
export function adoOrganizationUrl(organization: string): string {
  return `https://${ADO_HOST}/${encodeURIComponent(organization)}`;
}

/** `https://dev.azure.com/{organization}/{project}`: the project's web UI and REST API root. */
export function adoProjectUrl(organization: string, project: string): string {
  return `${adoOrganizationUrl(organization)}/${encodeURIComponent(project)}`;
}

/** An organization name as it appears in https://dev.azure.com/{organization} (never a URL). */
export const ADO_ORGANIZATION_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,48}[A-Za-z0-9])?$/;

/** Azure DevOps' limit for one pull request comment, applied to the text exactly as it is sent. */
export const MAX_COMMENT_LENGTH = 150_000;

/** Azure DevOps Git 7.1 pull request update limit, including line endings. */
export const MAX_PR_DESCRIPTION_LENGTH = 4_000;

/**
 * Bookkeeping fields Azure DevOps stamps on (almost) every revision. They say nothing a reader of a
 * work item's history cares about, so both the server and the web app drop them from change lists.
 */
export const WORK_ITEM_BOOKKEEPING_FIELDS: ReadonlySet<string> = new Set([
  'System.Rev',
  'System.ChangedDate',
  'System.ChangedBy',
  'System.CommentCount',
  'System.AuthorizedDate',
  'System.AuthorizedAs',
  'System.RevisedDate',
  'System.Watermark',
  'System.PersonId',
  'Microsoft.VSTS.Common.StateChangeDate',
  'Microsoft.VSTS.Common.ActivatedDate',
  'Microsoft.VSTS.Common.ActivatedBy',
  'Microsoft.VSTS.Common.ResolvedDate',
  'Microsoft.VSTS.Common.ResolvedBy',
  'Microsoft.VSTS.Common.ClosedDate',
  'Microsoft.VSTS.Common.ClosedBy',
]);
