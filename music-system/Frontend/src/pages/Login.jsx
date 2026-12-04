import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      headline="Welcome back"
      blurb="Log in to pick up your playlists, liked songs and everything you played last."
      title="Log In"
    >
      <form onSubmit={submit} noValidate>
        <label className="field">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="email" required />
          <Mail size={20} />
        </label>
        <label className="field">
          <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" required />
          <button type="button" className="field-toggle" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff size={20} /> : <Lock size={20} />}
          </button>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="auth-actions">
          <button className="pill-btn" disabled={busy || !email || !password}>{busy ? 'Logging in…' : 'Log In  >'}</button>
          <Link to="/register" className="text-link">Create An Account?</Link>
        </div>
      </form>
    </AuthShell>
  );
}
