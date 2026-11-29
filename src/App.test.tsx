import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';

vi.mock('./auth/AuthGate', () => ({
  AuthGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useSession: () => ({ email: 'philparker32@gmail.com' }),
}));
vi.mock('./lib/stock', () => ({
  listLocations: vi.fn().mockResolvedValue([]),
  listItems: vi.fn().mockResolvedValue([]),
  currentMealPlan: vi.fn().mockResolvedValue(null),
}));

import App from './App';

test('renders app shell nav', () => {
  render(<App />);
  for (const name of ['Home', 'Stock', 'Plan', 'Settings']) {
    expect(screen.getByRole('link', { name })).toBeInTheDocument();
  }
});
