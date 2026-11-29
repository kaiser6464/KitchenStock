import { render, screen, waitFor } from '@testing-library/react';
import { vi, beforeEach } from 'vitest';

const signOut = vi.fn().mockResolvedValue({});
let session: { user: { email: string } } | null = null;
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: () => signOut(),
      signInWithOAuth: vi.fn(),
      signInWithOtp: vi.fn(),
    },
  },
}));

import { AuthGate } from './AuthGate';

beforeEach(() => { signOut.mockClear(); });

test('no session shows Google sign-in', async () => {
  session = null;
  render(<AuthGate><p>secret</p></AuthGate>);
  expect(await screen.findByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  expect(screen.queryByText('secret')).not.toBeInTheDocument();
});

test('household member (any case) sees the app', async () => {
  session = { user: { email: 'Philparker32@gmail.com' } };
  render(<AuthGate><p>secret</p></AuthGate>);
  expect(await screen.findByText('secret')).toBeInTheDocument();
});

test('stranger is turned away and signed out', async () => {
  session = { user: { email: 'stranger@example.com' } };
  render(<AuthGate><p>secret</p></AuthGate>);
  expect(await screen.findByText(/only for the Parker household/i)).toBeInTheDocument();
  await waitFor(() => expect(signOut).toHaveBeenCalled());
  expect(screen.queryByText('secret')).not.toBeInTheDocument();
});
