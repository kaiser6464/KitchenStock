import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  session: null as null | { user: { email: string } },
  cb: null as null | ((e: string, s: unknown) => void),
  signInWithOAuth: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn(),
}));
vi.mock('../lib/supabase', () => ({
  supabase: { auth: {
    getSession: async () => ({ data: { session: h.session } }),
    onAuthStateChange: (cb: (e: string, s: unknown) => void) => { h.cb = cb; return { data: { subscription: { unsubscribe() {} } } }; },
    signOut: async () => { h.signOut(); h.cb?.('SIGNED_OUT', null); return {}; },
    signInWithOAuth: h.signInWithOAuth, signInWithOtp: vi.fn(),
  } },
}));
import { AuthGate } from './AuthGate';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.location.hash = ''; h.session = null; vi.clearAllMocks(); });

test('signing in from a sticker remembers the space', async () => {
  window.location.hash = '#/c/fridge';
  render(<AuthGate><p>app</p></AuthGate>);
  await userEvent.click(await screen.findByRole('button', { name: /continue with google/i }));
  expect(localStorage.getItem('ks-return')).toBe('#/c/fridge');
});

test('after sign-in the remembered space is opened', async () => {
  localStorage.setItem('ks-return', '#/c/fridge');
  h.session = { user: { email: 'bethanyparker1706@gmail.com' } };
  render(<AuthGate><p>app</p></AuthGate>);
  await screen.findByText('app');
  await waitFor(() => expect(window.location.hash).toBe('#/c/fridge'));
  expect(localStorage.getItem('ks-return')).toBeNull();
});

test('turned-away message stays after the sign-out event', async () => {
  h.session = { user: { email: 'stranger@example.com' } };
  render(<AuthGate><p>app</p></AuthGate>);
  expect(await screen.findByText(/only for the Parker household/i)).toBeInTheDocument();
  await waitFor(() => expect(h.signOut).toHaveBeenCalled());
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(screen.getByText(/only for the Parker household/i)).toBeInTheDocument();
});

test('an expired email link explains itself', async () => {
  window.location.hash = '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired';
  render(<AuthGate><p>app</p></AuthGate>);
  expect(await screen.findByText(/email link is invalid or has expired/i)).toBeInTheDocument();
  expect(window.location.hash).toBe('');
});

test('a turned-away sign-in forgets the remembered space', async () => {
  localStorage.setItem('ks-return', '#/c/fridge');
  h.session = { user: { email: 'stranger@example.com' } };
  render(<AuthGate><p>app</p></AuthGate>);
  await screen.findByText(/only for the Parker household/i);
  expect(localStorage.getItem('ks-return')).toBeNull();
});
