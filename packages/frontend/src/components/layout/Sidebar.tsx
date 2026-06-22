import React from 'react';
import { NavLink as RouterNavLink } from 'react-router-dom';
import { Nav, NavItem, NavLink, Button } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTachometerAlt,
  faCashRegister,
  faBoxes,
  faWarehouse,
  faUsers,
  faReceipt,
  faChartBar,
  faUsersCog,
  faCog,
  faTimes,
  faCodeBranch,
  faExchangeAlt,
  faPrint,
} from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/dashboard', icon: faTachometerAlt, labelKey: 'nav.dashboard' },
  { to: '/pos', icon: faCashRegister, labelKey: 'nav.pos' },
  { to: '/products', icon: faBoxes, labelKey: 'nav.products' },
  { to: '/inventory', icon: faWarehouse, labelKey: 'nav.inventory' },
  { to: '/customers', icon: faUsers, labelKey: 'nav.customers' },
  { to: '/sales', icon: faReceipt, labelKey: 'nav.sales' },
  { to: '/branches', icon: faCodeBranch, labelKey: 'nav.branches', ownerOnly: true },
  { to: '/stock-transfers', icon: faExchangeAlt, labelKey: 'nav.stockTransfers', managerOnly: true },
  { to: '/reports/sales', icon: faChartBar, labelKey: 'nav.reports' },
  { to: '/users', icon: faUsersCog, labelKey: 'nav.users' },
  { to: '/settings', icon: faCog, labelKey: 'nav.settings' },
] as const;

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const role = user?.role;

  const visibleItems = navItems.filter((item) => {
    if ('ownerOnly' in item && item.ownerOnly && role !== 'owner') return false;
    if ('managerOnly' in item && item.managerOnly && role === 'cashier') return false;
    return true;
  });

  return (
    <div className={`sidebar d-flex flex-column text-white vh-100 p-3${isOpen ? ' sidebar-open' : ''}`}>
      <div className="d-flex justify-content-between align-items-center mb-4 px-2">
        <h5 className="mb-0 fw-bold">{t('appName')}</h5>
        <Button
          color="link"
          className="text-white d-md-none p-0 ms-2"
          onClick={onClose}
          aria-label="Close menu"
        >
          <FontAwesomeIcon icon={faTimes} />
        </Button>
      </div>
      <Nav vertical pills className="flex-grow-1">
        {visibleItems.map((item) => (
          <NavItem key={item.to} className="mb-1">
            <NavLink
              tag={RouterNavLink}
              to={item.to}
            >
              <FontAwesomeIcon icon={item.icon} fixedWidth className="me-2" />
              {t(item.labelKey)}
            </NavLink>
          </NavItem>
        ))}
      </Nav>
    </div>
  );
}
