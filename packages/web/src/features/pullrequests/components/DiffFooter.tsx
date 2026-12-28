import { ChevronLeft, ChevronRight, MessageSquarePlus } from 'lucide-react';
import type { FileNeighbours } from '../model/files';
import { baseName } from '@/lib/format';
import { Button } from '@/ui';
import styles from './DiffFooter.module.css';

interface DiffFooterProps {
  neighbours?: FileNeighbours;
  onMove: (path: string) => void;
  onCommentOnFile: () => void;
}

/** Thumb-zone controls of the diff screen: previous file, comment on the file, next file. */
export function DiffFooter({ neighbours, onMove, onCommentOnFile }: DiffFooterProps) {
  const previous = neighbours?.previous;
  const next = neighbours?.next;
  return (
    <div className={styles.bar}>
      <Button
        variant="secondary"
        icon={<ChevronLeft size={18} />}
        disabled={!previous}
        aria-label={previous ? `Previous file, ${baseName(previous.path)}` : 'No previous file'}
        onClick={() => previous && onMove(previous.path)}
      >
        Prev
      </Button>
      <Button variant="ghost" icon={<MessageSquarePlus size={18} />} onClick={onCommentOnFile}>
        Comment
      </Button>
      <Button
        variant="secondary"
        disabled={!next}
        aria-label={next ? `Next file, ${baseName(next.path)}` : 'No next file'}
        onClick={() => next && onMove(next.path)}
      >
        <span className={styles.next}>
          Next
          <ChevronRight size={18} aria-hidden />
        </span>
      </Button>
    </div>
  );
}
