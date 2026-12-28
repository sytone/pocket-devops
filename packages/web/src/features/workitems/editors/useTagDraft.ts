import { useCallback, useState } from 'react';
import { addTags } from '../model/tags';

/** The tags being edited plus the text typed but not yet added, so Save never loses a half-finished tag. */
export function useTagDraft(initial: readonly string[]) {
  const [tags, setTags] = useState<string[]>([...initial]);
  const [text, setText] = useState('');
  const finalTags = useCallback(() => addTags(tags, text), [tags, text]);
  return { tags, setTags, text, setText, finalTags };
}

export type TagDraft = ReturnType<typeof useTagDraft>;
