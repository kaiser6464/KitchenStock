import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import SignIn from './SignIn';

export const ALLOWED_EMAILS = ['philparker32@gmail.com', 'bethanyparker1706@gmail.com'];

const SessionCtx = createContext<{ email: string }>({ email: '' });
export const useSession = () => useContext(SessionCtx);

type State = { kind: 'loading' } | { kind: 'out' } | { kind: 'denied'; email: string } | { kind: 'in'; email: string };

function stateFor(email: string | undefined | null): State {
  if (!email) return { kind: 'out' };
  const e = email.toLowerCase();
  return ALLOWED_EMAILS.includes(e) ? { kind: 'in', email: e } : { kind: 'denied', email: e };
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setState(stateFor(data.session?.user?.email)));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setState(stateFor(session?.user?.email)));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (state.kind === 'denied') supabase.auth.signOut();
  }, [state.kind]);

  if (state.kind === 'loading') return <div className="centre muted">Loading…</div>;
  if (state.kind === 'out') return <SignIn />;
  if (state.kind === 'denied')
    return (
      <div className="centre">
        <h1>Sorry</h1>
        <p>This app is only for the Parker household. {state.email} isn't on the list.</p>
        <button onClick={() => setState({ kind: 'out' })}>Try another account</button>
      </div>
    );
  return <SessionCtx.Provider value={{ email: state.email }}>{children}</SessionCtx.Provider>;
}
