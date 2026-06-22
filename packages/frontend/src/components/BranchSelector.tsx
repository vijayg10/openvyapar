import React from 'react';
import { Input } from 'reactstrap';
import { useBranch } from '../context/BranchContext';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';

export default function BranchSelector() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { activeBranchId, activeBranch, branches, setActiveBranch } = useBranch();

  if (user?.role !== 'owner') {
    return activeBranch ? (
      <span className="badge bg-secondary me-2">{activeBranch.name || t('common.branch')}</span>
    ) : null;
  }

  if (branches.length <= 1) return null;

  return (
    <Input
      type="select"
      bsSize="sm"
      value={activeBranchId || ''}
      onChange={(e) => setActiveBranch(e.target.value)}
      className="me-2"
      style={{ width: 'auto', maxWidth: 200 }}
    >
      {branches.map((b) => (
        <option key={b.id} value={b.id}>{b.name}</option>
      ))}
    </Input>
  );
}
