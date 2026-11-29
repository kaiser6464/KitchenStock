import { useState } from 'react';
import { supabase } from '../lib/supabase';

const redirectTo = () => `${window.location.origin}/KitchenStock/`;

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } });
    if (error) setMsg(error.message);
  }

  async function magic(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo() } });
    setMsg(error ? error.message : `Check ${email.trim()} for a sign-in link.`);
  }

  return (
    <div className="centre signin">
      <img src="/KitchenStock/icon-192.png" alt="" width={72} height={72} />
      <h1>Kitchen Stock</h1>
      <button className="primary big" onClick={google}>Continue with Google</button>
      <form onSubmit={magic} className="stack">
        <label htmlFor="email" className="muted">Or get a sign-in link by email</label>
        <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" />
        <button type="submit">Email me a link</button>
      </form>
      {msg && <p className="muted">{msg}</p>}
    </div>
  );
}
