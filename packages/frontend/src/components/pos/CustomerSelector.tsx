import React, { useState, useEffect, useCallback } from 'react';
import { Input, ListGroup, ListGroupItem, Badge } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';

interface Customer {
  id: string;
  name: string;
  phone: string;
}

interface CustomerSelectorProps {
  customerId: string | null;
  onSelect: (customerId: string | null) => void;
}

export default function CustomerSelector({ customerId, onSelect }: CustomerSelectorProps) {
  const { t } = useTranslation('customers');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Customer[]>([]);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const fetchCustomers = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    try {
      const params = new URLSearchParams({ search: query, limit: '10' });
      const res = await api<{ success: boolean; data: Customer[] }>(`/api/customers?${params.toString()}`);
      setResults(res.data);
    } catch {
      setResults([]);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, fetchCustomers]);

  useEffect(() => {
    if (!customerId) {
      setSelected(null);
      setSearch('');
    }
  }, [customerId]);

  const handleSelect = (customer: Customer) => {
    setSelected(customer);
    setSearch('');
    setShowDropdown(false);
    onSelect(customer.id);
  };

  const handleClear = () => {
    setSelected(null);
    setSearch('');
    onSelect(null);
  };

  if (selected) {
    return (
      <div className="d-flex align-items-center">
        <Badge color="info" className="me-2 py-1 px-2">
          {selected.name} ({selected.phone})
        </Badge>
        <span
          style={{ cursor: 'pointer' }}
          className="text-danger small"
          onClick={handleClear}
        >
          x
        </span>
      </div>
    );
  }

  return (
    <div className="position-relative">
      <Input
        type="text"
        bsSize="sm"
        placeholder={t('name') + ' / ' + t('phone')}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setShowDropdown(true);
        }}
        onFocus={() => setShowDropdown(true)}
        onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
      />
      {showDropdown && results.length > 0 && (
        <ListGroup
          className="position-absolute w-100"
          style={{ zIndex: 1050, maxHeight: '200px', overflow: 'auto' }}
        >
          {results.map((c) => (
            <ListGroupItem
              key={c.id}
              action
              onClick={() => handleSelect(c)}
              style={{ cursor: 'pointer' }}
            >
              {c.name} - {c.phone}
            </ListGroupItem>
          ))}
        </ListGroup>
      )}
    </div>
  );
}
