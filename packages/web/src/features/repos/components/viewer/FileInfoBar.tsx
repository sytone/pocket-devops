import { formatBytes } from '@/lib/format';
import styles from './FileInfoBar.module.css';

interface FileInfoBarProps {
  size: number;
  language?: string;
  lines?: number;
}

/** One quiet line of facts about the open file. */
export function FileInfoBar({ size, language, lines }: FileInfoBarProps) {
  const facts = [
    size ? formatBytes(size) : undefined,
    lines !== undefined ? `${lines.toLocaleString()} ${lines === 1 ? 'line' : 'lines'}` : undefined,
    language,
  ].filter(Boolean);
  if (facts.length === 0) return null;
  return (
    <p className={styles.bar}>
      {facts.map((fact, index) => (
        <span key={index}>{fact}</span>
      ))}
    </p>
  );
}
