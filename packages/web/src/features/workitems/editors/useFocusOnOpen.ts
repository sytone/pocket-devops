import { useEffect, useRef } from 'react';

/**
 * Focuses the first text field inside the returned container once its sheet has finished grabbing
 * focus itself (sheets focus their panel on open), with the caret at the end or the text selected.
 */
export function useFocusOnOpen<T extends HTMLElement = HTMLDivElement>(selectText = false) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      const field = ref.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        'input, textarea',
      );
      if (!field) return;
      field.focus();
      if (selectText) field.select();
      else field.setSelectionRange(field.value.length, field.value.length);
    }, 80);
    return () => clearTimeout(timer);
  }, [selectText]);
  return ref;
}
