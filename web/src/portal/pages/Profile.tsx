import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api, ApiError } from '../api';
import { initials } from '../names';
import PageHeader from '../PageHeader';
import { PasswordField } from '../facade/ui';
import { IconLogout } from '../../components/Icons';

const MIN_LENGTH = 8;

/**
 * My details: what building management holds for the home (shown, not changed here), the form to
 * change the password, and Sign out.
 */
export default function Profile() {
  const { account, logout } = useAuth();
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    if (next !== again) {
      setError('The two new passwords are not the same.');
      return;
    }
    setSubmitting(true);
    try {
      await api.patch('/auth/password', { currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setAgain('');
      setSuccess(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change your password.');
    } finally {
      setSubmitting(false);
    }
  }

  async function signOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="rs-page">
      <PageHeader title="My details" lede="What building management holds for your home, and your password." />

      <div className="fc-split is-even">
        <div>
          <section className="fc-card fc-identity" aria-label="Your account">
            <span className="fc-person-face" aria-hidden="true">
              {initials(account?.name)}
            </span>
            <div>
              <h2>{account?.name}</h2>
              <p>{account?.email}</p>
            </div>
          </section>

          <section className="fc-card" aria-labelledby="details-title">
            <h2 id="details-title">Your details</h2>
            <dl className="fc-detail-list">
              <div>
                <dt>Email</dt>
                <dd>{account?.email}</dd>
              </div>
              <div>
                <dt>Home</dt>
                <dd>{account?.unit ? `Block ${account.unit.block}, ${account.unit.number}` : 'Not linked to a home'}</dd>
              </div>
              <div>
                <dt>Voting</dt>
                <dd>One vote for your home</dd>
              </div>
            </dl>
            <p className="fc-hint">
              To change your name, your email or your home, ask building management: they keep the owners’ list this
              account belongs to.
            </p>
          </section>

          <button type="button" className="fc-btn is-plain" onClick={signOut}>
            <IconLogout size={22} />
            Sign out
          </button>
        </div>

        <section className="fc-card fc-split-main" aria-labelledby="password-title">
          <h2 id="password-title">Change my password</h2>

          <form className="fc-form" onSubmit={handleSubmit}>
            <PasswordField label="Your password now" value={current} onChange={setCurrent} autoComplete="current-password" />
            <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" minLength={MIN_LENGTH} />
            <PasswordField label="The new password again" value={again} onChange={setAgain} autoComplete="new-password" minLength={MIN_LENGTH} />

            <p className="fc-hint">At least {MIN_LENGTH} characters. A short sentence you will remember works well.</p>

            {error && (
              <p className="fc-alert" role="alert">
                {error}
              </p>
            )}

            {success && (
              <p className="fc-alert is-good" role="status">
                Your password is changed. Use the new one next time you sign in.
              </p>
            )}

            <button type="submit" className="fc-btn" disabled={submitting}>
              {submitting ? 'Saving…' : 'Change my password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
