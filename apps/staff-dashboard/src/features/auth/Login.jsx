import React, { useState } from 'react';
import { staffApi } from '../../lib/api.mjs';

export function Login({ onLogin }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      onLogin(await staffApi('/login', {
        method: 'POST', body: { email: String(form.get('email')).trim(), password: form.get('password') },
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return <main className="login">
    <div className="login-brand">
      <span className="eyebrow">Restaurant operations</span>
      <h1>Staff workspace</h1>
      <p>One place for table orders, kitchen tickets and counter service.</p>
    </div>
    <form className="panel stack" onSubmit={submit}>
      <h2>Staff sign-in</h2>
      <label>Email<input autoComplete="username" type="email" name="email" required /></label>
      <label>Password<input autoComplete="current-password" type="password" name="password" required /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </main>;
}
