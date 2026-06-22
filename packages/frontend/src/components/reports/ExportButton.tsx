import React, { useState } from 'react';
import {
  ButtonDropdown,
  DropdownToggle,
  DropdownMenu,
  DropdownItem,
  Spinner,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';

interface ExportButtonProps {
  endpoint: string;
  params?: Record<string, string>;
}

export default function ExportButton({ endpoint, params = {} }: ExportButtonProps) {
  const { t } = useTranslation('reports');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleExport = async (format: 'csv' | 'pdf') => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({ ...params, format });
      const blob = await api<Blob>(`${endpoint}?${queryParams.toString()}`, {
        headers: { Accept: format === 'csv' ? 'text/csv' : 'application/pdf' },
      });

      const url = window.URL.createObjectURL(blob instanceof Blob ? blob : new Blob([JSON.stringify(blob)]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `report.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch {
      // Export errors are non-critical
    } finally {
      setLoading(false);
    }
  };

  return (
    <ButtonDropdown isOpen={open} toggle={() => setOpen(!open)}>
      <DropdownToggle color="secondary" caret disabled={loading}>
        {loading ? <Spinner size="sm" /> : t('export')}
      </DropdownToggle>
      <DropdownMenu>
        <DropdownItem onClick={() => handleExport('csv')}>{t('csv')}</DropdownItem>
        <DropdownItem onClick={() => handleExport('pdf')}>{t('pdf')}</DropdownItem>
      </DropdownMenu>
    </ButtonDropdown>
  );
}
