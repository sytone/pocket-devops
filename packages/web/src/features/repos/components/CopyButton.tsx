import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IconButton } from '@/ui';
import { useCopy } from '../hooks/useCopy';

interface CopyButtonProps {
  text: string;
  /** What is being copied, e.g. "Copy commit id". */
  label: string;
  /** Toast text after a successful copy. */
  message?: string;
}

/** Icon button that copies `text` and briefly shows a check mark. */
export function CopyButton({ text, label, message }: CopyButtonProps) {
  const copy = useCopy();
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    if (!(await copy(text, message))) return;
    setDone(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 1600);
  };

  return (
    <IconButton label={label} onClick={() => void onClick()}>
      {done ? <Check size={18} /> : <Copy size={18} />}
    </IconButton>
  );
}
