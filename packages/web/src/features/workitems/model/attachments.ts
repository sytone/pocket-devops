import type { WorkItemRelation } from '@pocket/shared';

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif']);

const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
};

export const isImageName = (name: string | undefined): boolean =>
  IMAGE_EXTENSIONS.has(extensionOf(name ?? ''));

export interface AttachmentFile {
  key: string;
  name: string;
  url: string;
  sizeBytes?: number;
  image: boolean;
  comment?: string;
}

/** Attachment relations as plain file descriptions, in the order the server lists them. */
export function toAttachmentFiles(relations: readonly WorkItemRelation[]): AttachmentFile[] {
  return relations
    .filter((relation) => relation.kind === 'attachment')
    .map((relation, index) => {
      const name = relation.name?.trim() || 'attachment';
      return {
        key: `${relation.url}:${index}`,
        name,
        url: relation.url,
        sizeBytes: relation.sizeBytes,
        image: isImageName(name),
        comment: relation.comment?.trim() || undefined,
      };
    });
}
