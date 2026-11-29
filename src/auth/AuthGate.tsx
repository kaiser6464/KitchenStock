import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import SignIn from './SignIn';

export const ALLOWED_EMAILS = ['philparker32@gmail.com', 'bethanyparker1706@gmail.com'];
export const RETURN_KEY = 'ks-return';

const SessionCtx = createContext<{ email: string }>({ email: '' });
export const useSession = () => useContext(SessionCtx);

type State = { kind: 'loading' } | { kind: 'out' } | { kind: 'denied'; email: string } | { kind: 'in'; email: string };

function stateFor(email: string | undefined | null): State {
  if (!email) return { kind: 'out' };
  const e = email.toLowerCase();
  return ALLOWED_EMAILS.includes(e) ? { kind: 'in', email: e } : { kind: 'denied', email: e };
}

// Supabase reports a failed email link in the URL hash. Read it once and clear it.
function takeAuthError(): string | null {
  const h = window.location.hash;
  if (!h.includes('error_description=')) return null;
  const msg = new URLSearchParams(h.slice(1)).get('error_description');
  history.replaceState(null, '', window.location.pathname + window.location.search);
  return msg;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [authError] = useState(takeAuthError);

  useEffect(() => {
    // Once turned away, stay on the explanation until the person chooses to try again.
    const apply = (next: State) => setState((cur) => (cur.kind === 'denied' && next.kind === 'out' ? cur : next));
    supabase.auth.getSession().then(({ data }) => apply(stateFor(data.session?.user?.email)));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => apply(stateFor(session?.user?.email)));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (state.kind === 'denied') { localStorage.removeItem(RETURN_KEY); supabase.auth.signOut(); }
    if (state.kind === 'in') {
      const ret = localStorage.getItem(RETURN_KEY);
      if (ret) {
        localStorage.removeItem(RETURN_KEY);
        // After Supabase has tidied the sign-in tokens out of the URL, go to the space the sticker opened.
        setTimeout(() => { window.location.hash = ret; }, 0);
      }
    }
  }, [state.kind]);

  if (state.kind === 'loading') return <div className="centre muted">Loading…</div>;
  if (state.kind === 'out') return <SignIn notice={authError} />;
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
