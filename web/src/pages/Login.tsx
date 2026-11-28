import { useState, type FormEvent } from 'react';
import { useNavigate, Navigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../portal/AuthContext';
import EntryScreen from '../portal/facade/EntryScreen';
import { PasswordField } from '../portal/facade/ui';

function homeFor(role: string | undefined) {
  return role === 'ADMIN' ? '/admin' : '/portal';
}

export default function Login() {
  const { account, login, error } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (account) {
    const from = (location.state as { from?: string } | null)?.from ?? homeFor(account.role);
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      navigate(homeFor(loggedIn.role), { replace: true });
    } catch {
      // error is surfaced through useAuth().error
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <EntryScreen title="Welcome home." lede="Sign in with the email and password building management sent you.">
      <form className="fc-form" onSubmit={handleSubmit}>
        <label className="fc-field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            required
          />
        </label>

        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />

        {error && (
          <p className="fc-alert" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="fc-btn" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="fc-entry-help">Forgotten your password? Building management can give you a new one.</p>

      <Link to="/" className="fc-btn is-text">
        Back to the Garden View website
      </Link>
    </EntryScreen>
  );
}
