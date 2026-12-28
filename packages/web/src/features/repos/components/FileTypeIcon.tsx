import {
  BookOpen,
  File,
  FileArchive,
  FileCode,
  FileCog,
  FileImage,
  FileSpreadsheet,
  FileTerminal,
  FileText,
  Folder,
  Package,
  type LucideIcon,
} from 'lucide-react';
import { fileIconKind, fileIconTone, type FileIconKind } from '../lib/file-icons';
import { IconTile } from './IconTile';

const ICONS: Record<FileIconKind, LucideIcon> = {
  folder: Folder,
  code: FileCode,
  markdown: BookOpen,
  image: FileImage,
  config: FileCog,
  project: Package,
  script: FileTerminal,
  data: FileSpreadsheet,
  archive: FileArchive,
  document: File,
  text: FileText,
};

interface FileTypeIconProps {
  name: string;
  isFolder?: boolean;
  size?: number;
}

/** Icon tile for a file or folder, chosen from its name. Decorative: the name is always shown beside it. */
export function FileTypeIcon({ name, isFolder = false, size = 36 }: FileTypeIconProps) {
  const kind = fileIconKind(name, isFolder);
  const Icon = ICONS[kind];
  return (
    <IconTile tone={fileIconTone(kind)} size={size}>
      <Icon size={Math.round(size * 0.5)} strokeWidth={2} />
    </IconTile>
  );
}
