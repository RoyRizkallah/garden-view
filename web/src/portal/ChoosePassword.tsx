import { useState, type FormEvent } from 'react';
import { api, ApiError } from './api';
import { useAuth } from './AuthContext';
import Photo from '../components/Photo';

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
    <div className="rs-login">
      <div className="rs-login-visual">
        <Photo src="/images/shoot/block-c-1.jpg" alt="" sizes="55vw" priority />
        <div className="rs-login-quote">
          <p>Garden View · Beirut Central District</p>
          <h2>One building. Forty-one homes. A quieter way to run it.</h2>
        </div>
      </div>

      <div className="rs-login-form-wrap">
        <div className="rs-login-card">
          <div className="rs-login-brand">
            <img src="/images/logo-icon-128.png" alt="" width={46} height={39} />
            <span>
              <strong>Garden View</strong>
              <span>Beirut Central District</span>
            </span>
          </div>

          <h1>Choose your password.</h1>
          <p className="rs-login-sub">
            {account?.name ? `Welcome, ${account.name}. ` : ''}You signed in with a password building management sent
            you. Choose your own to open your portal; only you will know it.
          </p>

          <form className="rs-login-form" onSubmit={handleSubmit}>
            <label className="rs-field">
              <span>New password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                minLength={MIN_LENGTH}
                required
                autoFocus
              />
            </label>

            <label className="rs-field">
              <span>The same password again</span>
              <input
                type="password"
                value={again}
                onChange={(event) => setAgain(event.target.value)}
                autoComplete="new-password"
                minLength={MIN_LENGTH}
                required
              />
            </label>

            <p className="rs-login-help" style={{ marginTop: 0 }}>
              At least {MIN_LENGTH} characters. A short sentence you will remember works well.
            </p>

            {error && (
              <div className="rs-login-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="rs-btn rs-btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save and open my portal'}
            </button>
          </form>

          <button type="button" className="rs-login-back" onClick={() => logout()}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
