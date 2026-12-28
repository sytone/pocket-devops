import { useMemo } from 'react';
import type { HighlightedText } from '@pocket/shared';
import { segmentByRanges } from '../query';
import styles from './Highlight.module.css';

/** Text with the matched ranges emphasised. Nothing is ever injected as HTML. */
export function Highlight({ text, ranges }: HighlightedText) {
  const segments = useMemo(() => segmentByRanges(text, ranges), [text, ranges]);
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? (
          <mark key={index} className={styles.mark}>
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}
