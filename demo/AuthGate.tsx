export const ALLOWED_EMAILS: string[] = [];
export const RETURN_KEY = 'ks-return';
export const useSession = () => ({ email: 'philparker32@gmail.com' });
export function AuthGate({ children }: { children: React.ReactNode }) { return <>{children}</>; }
