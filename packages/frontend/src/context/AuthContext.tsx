import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { api } from '../services/api';

interface User {
  id: string;
  name: string;
  phone: string;
  role: string;
  tenantId: string;
  assignedBranchId: string | null;
}

interface Tenant {
  id: string;
  name: string;
  gstin: string;
  stateCode: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  tenant: Tenant | null;
  isAuthenticated: boolean;
}

interface AuthContextType extends AuthState {
  login: (phone: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getInitialAuthState(): AuthState {
  try {
    const token = localStorage.getItem('token');
    const userJson = localStorage.getItem('user');
    const tenantJson = localStorage.getItem('tenant');

    if (token && userJson && tenantJson) {
      const user = JSON.parse(userJson) as User;
      const tenant = JSON.parse(tenantJson) as Tenant;
      return { user, token, tenant, isAuthenticated: true };
    }
  } catch {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('tenant');
  }
  return { user: null, token: null, tenant: null, isAuthenticated: false };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(getInitialAuthState);

  const login = useCallback(async (phone: string, password: string) => {
    const response = await api<{ success: boolean; data: { token: string; user: any; tenant: any } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    });

    const { token, user: apiUser, tenant: apiTenant } = response.data;
    const user: User = {
      id: apiUser.id,
      name: apiUser.name,
      phone: apiUser.phone,
      role: apiUser.role,
      tenantId: apiUser.tenant_id,
      assignedBranchId: apiUser.assigned_branch_id ?? null,
    };
    const tenant: Tenant = {
      id: apiTenant.id,
      name: apiTenant.name,
      gstin: apiTenant.gstin,
      stateCode: apiTenant.state_code,
    };

    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('tenant', JSON.stringify(tenant));

    setState({ user, token, tenant, isAuthenticated: true });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('tenant');
    setState({ user: null, token: null, tenant: null, isAuthenticated: false });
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
