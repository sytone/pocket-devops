import { z } from 'zod';

/**
 * The org chart offered by "Assign to": everyone under one person in Microsoft Entra ID (directly or
 * through their reports). Discovering someone here does not mean Azure DevOps lets them be assigned;
 * Azure DevOps still decides when the work item is saved.
 */

/** No org chart. */
export const ORG_CHART_OFF = 'off';
/** Everyone under the signed-in user. */
export const ORG_CHART_ME = 'me';

/** An Entra object id or any GUID-shaped id. */
export const GUID_PATTERN =
  /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;

/** A plain address such as `someone@contoso.com` (user principal name or mail). */
export const EMAIL_ADDRESS = /^[^\s@<>()[\]",;:\\]+@[^\s@<>()[\]",;:\\]+\.[^\s@<>()[\]",;:\\]+$/;

/**
 * `off`, `me`, a manager's address (UPN or mail) or Entra object id, normalized to lower case.
 * Undefined when the text is none of those.
 */
export function normalizeOrgChartRoot(raw: string | undefined): string | undefined {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === ORG_CHART_OFF || value === ORG_CHART_ME) return value;
  if (value.length <= 320 && (EMAIL_ADDRESS.test(value) || GUID_PATTERN.test(value))) return value;
  return undefined;
}

/** A person found under the chosen root. */
export interface DirectoryPerson {
  /** Entra object id. */
  id: string;
  displayName: string;
  /**
   * The address to assign with: the user principal name, else the mail address. Absent when the directory
   * shows no usable address; such a person is shown for their place in the tree but cannot be picked.
   */
  address?: string;
  /** The other address when it differs, used to recognise the same person elsewhere. */
  otherAddress?: string;
  /** Entra id of their manager in this tree; absent for the root. */
  managerId?: string;
  /** 0 for the root, 1 for direct reports, 2 for their reports... */
  depth: number;
  /** Their reports could not all be read (an error, or a paging or depth limit): there may be more. */
  incomplete?: boolean;
}

export interface DirectoryReports {
  /** The root itself is `people[0]`. */
  people: DirectoryPerson[];
  /** Managers whose reports could not all be read (throttling, permissions, errors). */
  unavailableBranches: number;
  /** A size, depth or paging limit stopped the walk, so there may be more people. */
  truncated: boolean;
  /** People listed without a usable address (shown in the tree, not assignable). */
  withoutAddress: number;
  /** When the server read the directory (ISO time). */
  loadedAt: string;
}

/** Org chart defaults: what this installation uses until the user picks something in Settings. */
export interface DirectorySettings {
  defaultRoot: string;
}

export const directoryReportsSchema = z
  .object({
    root: z
      .string()
      .max(320)
      .transform((value, ctx) => {
        const root = normalizeOrgChartRoot(value);
        if (!root || root === ORG_CHART_OFF) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'must be "me", an email address or an Entra object id',
          });
          return z.NEVER;
        }
        return root;
      }),
    /** Read the directory again instead of using the saved copy. */
    refresh: z.boolean().optional(),
  })
  .strict();
export type DirectoryReportsInput = z.input<typeof directoryReportsSchema>;
