export function AuthGate({ children }: { children: React.ReactNode }) { return <>{children}</>; }
export function useSession() { return { email: '' }; }
