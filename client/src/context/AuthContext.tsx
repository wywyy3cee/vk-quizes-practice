import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../api/client';
import { disconnectSocket } from '../api/socket';

interface User { id: string; email: string; displayName: string; }
interface AuthContextType { user: User | null; loading: boolean; login: (e: string, p: string) => Promise<void>; register: (e: string, p: string, d: string) => Promise<void>; logout: () => void; }

const AuthContext = createContext<AuthContextType | null>(null);
export function useAuth() { const ctx = useContext(AuthContext); if (!ctx) throw new Error('useAuth must be used within AuthProvider'); return ctx; }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { setLoading(false); return; }
    api.get('/auth/me').then((res) => setUser(res.data.user)).catch(() => localStorage.removeItem('token')).finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => { const res = await api.post('/auth/login', { email, password }); localStorage.setItem('token', res.data.token); setUser(res.data.user); };
  const register = async (email: string, password: string, displayName: string) => { const res = await api.post('/auth/register', { email, password, displayName }); localStorage.setItem('token', res.data.token); setUser(res.data.user); };
  const logout = () => {
    disconnectSocket();
    localStorage.removeItem('token');
    sessionStorage.removeItem('playState');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}
