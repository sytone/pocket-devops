import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { logout } from '@/api/meta';
import { Button, ConfirmSheet, useToast } from '@/ui';

/** Forgets this browser: the access code is needed again afterwards. */
export function SignOutSection() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const signOut = async () => {
    setBusy(true);
    try {
      await logout();
      // A full reload drops every cached query and returns to the code screen.
      window.location.replace('/');
    } catch {
      setBusy(false);
      toast.error('Could not sign out. Check your connection and try again.');
    }
  };

  return (
    <>
      <Button variant="secondary" block icon={<LogOut size={18} />} onClick={() => setOpen(true)}>
        Sign out of this browser
      </Button>
      <ConfirmSheet
        open={open}
        title="Sign out?"
        description="You will need the access code shown on the PC (or its QR code) to sign in again on this phone."
        confirmLabel="Sign out"
        danger
        loading={busy}
        onConfirm={() => void signOut()}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
