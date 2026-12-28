import { useCallback } from 'react';
import { useToast } from '@/ui';
import { copyToClipboard } from '../lib/clipboard';

/** Copies text and tells the user whether it worked. Resolves to whether the copy succeeded. */
export function useCopy(): (text: string, message?: string) => Promise<boolean> {
  const toast = useToast();
  return useCallback(
    async (text, message = 'Copied') => {
      try {
        await copyToClipboard(text);
        toast.success(message);
        return true;
      } catch {
        toast.error('Copying is blocked by this browser.');
        return false;
      }
    },
    [toast],
  );
}
