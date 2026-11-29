import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { RETURN_KEY } from './AuthGate';

const redirectTo = () => `${window.location.origin}/KitchenStock/`;

// Remember where the person was heading (e.g. a sticker's space) so we can go there after sign-in.
function rememberReturn() {
  const h = window.location.hash;
  if (h.startsWith('#/') && h !== '#/') sessionStorage.setItem(RETURN_KEY, h);
}

export default function SignIn({ notice }: { notice?: string | null }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(notice ? `${notice}. Please sign in again.` : null);

  async function google() {
    rememberReturn();
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } });
    if (error) setMsg(error.message);
  }

  async function magic(e: React.FormEvent) {
    e.preventDefault();
    rememberReturn();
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
