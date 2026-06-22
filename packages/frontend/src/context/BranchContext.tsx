import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

interface Branch {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

interface BranchContextType {
  activeBranchId: string | null;
  activeBranch: Branch | null;
  branches: Branch[];
  setActiveBranch: (branchId: string) => void;
  isLoading: boolean;
}

const BranchContext = createContext<BranchContextType | undefined>(undefined);

export function BranchProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setBranches([]);
      setActiveBranchId(null);
      return;
    }

    async function loadBranches() {
      setIsLoading(true);
      try {
        if (user?.role === 'owner') {
          const res = await api<{ success: boolean; data: Branch[] }>('/api/branches');
          const branchList = Array.isArray(res.data) ? res.data : [];
          setBranches(branchList);
          // Restore saved branch or default to first
          const saved = localStorage.getItem('activeBranchId');
          const validSaved = saved && branchList.some(b => b.id === saved);
          setActiveBranchId(validSaved ? saved : branchList[0]?.id ?? null);
        } else {
          // Non-owners see only their assigned branch (from token)
          const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
          if (storedUser.assignedBranchId) {
            setActiveBranchId(storedUser.assignedBranchId);
            setBranches([{ id: storedUser.assignedBranchId, code: '', name: '', is_active: true }]);
          }
        }
      } catch {
        // Silently fail - branches will be empty
      } finally {
        setIsLoading(false);
      }
    }
    loadBranches();
  }, [isAuthenticated, user?.role]);

  const setActiveBranch = useCallback((branchId: string) => {
    setActiveBranchId(branchId);
    localStorage.setItem('activeBranchId', branchId);
  }, []);

  const activeBranch = branches.find(b => b.id === activeBranchId) ?? null;

  return (
    <BranchContext.Provider value={{ activeBranchId, activeBranch, branches, setActiveBranch, isLoading }}>
      {children}
    </BranchContext.Provider>
  );
}

export function useBranch(): BranchContextType {
  const context = useContext(BranchContext);
  if (!context) {
    throw new Error('useBranch must be used within a BranchProvider');
  }
  return context;
}

export default BranchContext;
