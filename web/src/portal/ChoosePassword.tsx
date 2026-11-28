import { useState, type FormEvent } from 'react';
import { api, ApiError } from './api';
import { useAuth } from './AuthContext';
import EntryScreen from './facade/EntryScreen';
import { PasswordField } from './facade/ui';

const MIN_LENGTH = 8;

/**
 * Shown instead of the portal while a resident is on a temporary password (a new login, or one
 * management reset): they choose their own, then the portal opens. The server keeps the portal's
 * data closed until they do.
 */
export default function ChoosePassword() {
  const { account, passwordChosen, logout } = useAuth();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < MIN_LENGTH) {
      setError(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== again) {
      setError('The two passwords are not the same.');
      return;
    }
    setSaving(true);
    try {
      await api.patch('/auth/password', { newPassword: password });
      passwordChosen();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your password. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <EntryScreen
      title="Choose your password."
      lede={`${account?.name ? `Welcome, ${account.name}. ` : ''}You signed in with a password building management sent you. Now choose your own: only you will know it.`}
    >
      <form className="fc-form" onSubmit={handleSubmit}>
        <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" minLength={MIN_LENGTH} />
        <PasswordField label="The same password again" value={again} onChange={setAgain} autoComplete="new-password" minLength={MIN_LENGTH} />

        <p className="fc-hint">At least {MIN_LENGTH} characters. A short sentence you will remember works well.</p>

        {error && (
          <p className="fc-alert" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="fc-btn" disabled={saving}>
          {saving ? 'Saving…' : 'Save and open my portal'}
        </button>
      </form>

      <button type="button" className="fc-btn is-text" onClick={() => logout()}>
        Sign out
      </button>
    </EntryScreen>
  );
}
