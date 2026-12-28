import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@/api/client';
import { login } from '@/api/meta';
import { Button } from '@/ui/Button';
import { TextField } from '@/ui/Fields';
import styles from './LoginScreen.module.css';

/** Formats what was typed as XXXX-XXXX-XXXX so a generated code is easy to check by eye. */
export function formatAccessCode(input: string): string {
  const clean = input
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 32);
  return clean.match(/.{1,4}/g)?.join('-') ?? '';
}

interface LoginScreenProps {
  onAuthenticated: () => void;
  /** Set when the magic link in the QR code was rejected. */
  linkFailed?: boolean;
}

export function LoginScreen({ onAuthenticated, linkFailed }: LoginScreenProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | undefined>(
    linkFailed ? 'That sign-in link is no longer valid. Enter the access code instead.' : undefined,
  );
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await login(code);
      onAuthenticated();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={styles.page}>
      <form className={styles.card} onSubmit={(event) => void submit(event)}>
        <span className={styles.mark}>
          <KeyRound size={28} />
        </span>
        <h1 className={styles.title}>Pocket DevOps</h1>
        <p className={styles.lead}>
          Enter the access code shown on the PC that runs this app. You only need to do this once
          per phone.
        </p>
        <TextField
          label="Access code"
          value={code}
          onChange={(event) => setCode(formatAccessCode(event.target.value))}
          placeholder="XXXX-XXXX-XXXX"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="go"
          error={error}
          autoFocus
        />
        <Button
          type="submit"
          variant="primary"
          block
          loading={busy}
          disabled={code.replace(/-/g, '').length < 8}
        >
          Open
        </Button>
        <p className={styles.footnote}>
          Find it in the server window, or in the file .data/access-code.
        </p>
      </form>
    </main>
  );
}
