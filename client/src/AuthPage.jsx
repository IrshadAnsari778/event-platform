import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { api } from './api.js';

export default function AuthPage({ signup }) {
  const { org, login } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (org) return <Navigate to="/dashboard" replace />;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = Object.fromEntries(new FormData(e.target));
      login(await api(`/auth/${signup ? 'signup' : 'login'}`, { method: 'POST', body }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="card narrow">
      <h1>{signup ? 'Create your organization' : 'Log in'}</h1>
      <form onSubmit={submit}>
        {signup && <>
          <label>Organization name<input name="name" required /></label>
          <label>Phone<input name="phone" type="tel" pattern="\+?[0-9 \-]{7,15}" required /></label>
        </>}
        <label>Email<input name="email" type="email" required /></label>
        <label>Password<input name="password" type="password" minLength={signup ? 8 : undefined} required /></label>
        {signup && <>
          <label>Logo image link (optional)<input name="logoUrl" type="url" /></label>
          <label>Description<textarea name="description" rows="3" /></label>
        </>}
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : signup ? 'Sign up' : 'Log in'}</button>
      </form>
      <p>{signup ? <Link to="/login">I already have an account</Link> : <Link to="/signup">Create an account</Link>}</p>
    </main>
  );
}
