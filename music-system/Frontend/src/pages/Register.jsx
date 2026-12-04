import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, UserCircle2, Lock } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', username: '', password: '', role: 'user', acceptTerms: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters');
    if (!form.acceptTerms) return setError('Please accept the terms and conditions');
    setBusy(true);
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      headline="Don't Have An Account?"
      blurb="Register to listen to every song in the catalogue, build playlists and follow new releases. It's free!"
      title="Sign Up"
    >
      <form onSubmit={submit} noValidate>
        <label className="field">
          <input type="email" value={form.email} onChange={set('email')} placeholder="Email" autoComplete="email" required />
          <Mail size={20} />
        </label>
        <label className="field">
          <input value={form.username} onChange={set('username')} placeholder="Username" autoComplete="username" maxLength={24} required />
          <UserCircle2 size={20} />
        </label>
        <label className="field">
          <input type="password" value={form.password} onChange={set('password')} placeholder="Password" autoComplete="new-password" required />
          <Lock size={20} />
        </label>

        <fieldset className="role-pick">
          <legend>I want to</legend>
          <label className={form.role === 'user' ? 'on' : ''}>
            <input type="radio" name="role" value="user" checked={form.role === 'user'} onChange={set('role')} /> Listen to music
          </label>
          <label className={form.role === 'artist' ? 'on' : ''}>
            <input type="radio" name="role" value="artist" checked={form.role === 'artist'} onChange={set('role')} /> Upload my music
          </label>
        </fieldset>

        <label className="check">
          <input type="checkbox" checked={form.acceptTerms} onChange={set('acceptTerms')} />
          <span>I Agree To <b>Terms</b> And <b>Conditions</b> Of Service</span>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="auth-actions">
          <button className="pill-btn" disabled={busy}>{busy ? 'Creating…' : 'Sign Up  >'}</button>
          <Link to="/login" className="text-link">Have An Account?</Link>
        </div>
      </form>
    </AuthShell>
  );
}
