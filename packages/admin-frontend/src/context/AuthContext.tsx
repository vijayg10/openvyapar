import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { api } from '../services/api';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthState {
  user: AdminUser | null;
  token: string | null;
  isAuthenticated: boolean;
}

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => {
    try {
      const token = localStorage.getItem('admin_token');
      const userJson = localStorage.getItem('admin_user');
      if (token && userJson) {
        const user = JSON.parse(userJson) as AdminUser;
        return { user, token, isAuthenticated: true };
      }
    } catch {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
    }
    return { user: null, token: null, isAuthenticated: false };
  });

  const login = useCallback(async (email: string, password: string) => {
    const response = await api<{ success: boolean; data: { token: string; admin: any } }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const { token, admin } = response.data;
    const user: AdminUser = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    };

    localStorage.setItem('admin_token', token);
    localStorage.setItem('admin_user', JSON.stringify(user));

    setState({ user, token, isAuthenticated: true });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    setState({ user: null, token: null, isAuthenticated: false });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
