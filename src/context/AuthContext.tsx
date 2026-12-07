import { createContext, useContext, useState, type ReactNode } from 'react';

interface AuthContextValue {
  buyerToken: string | null;
  buyerEmail: string | null;
  adminToken: string | null;
  adminEmail: string | null;
  setBuyerSession: (token: string, email: string) => void;
  clearBuyerSession: () => void;
  setAdminSession: (token: string, email: string) => void;
  clearAdminSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [buyerToken, setBuyerToken] = useState<string | null>(null);
  const [buyerEmail, setBuyerEmail] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  return (
    <AuthContext.Provider
      value={{
        buyerToken,
        buyerEmail,
        adminToken,
        adminEmail,
        setBuyerSession: (token, email) => {
          setBuyerToken(token);
          setBuyerEmail(email);
        },
        clearBuyerSession: () => {
          setBuyerToken(null);
          setBuyerEmail(null);
        },
        setAdminSession: (token, email) => {
          setAdminToken(token);
          setAdminEmail(email);
        },
        clearAdminSession: () => {
          setAdminToken(null);
          setAdminEmail(null);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
