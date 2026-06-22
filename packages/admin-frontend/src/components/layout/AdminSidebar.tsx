import React from 'react';
import { NavLink as RouterNavLink } from 'react-router-dom';
import { Nav, NavItem, NavLink, Button } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTachometerAlt,
  faBuilding,
  faUsersCog,
  faSignOutAlt,
} from '@fortawesome/free-solid-svg-icons';

const navItems = [
  { to: '/dashboard', icon: faTachometerAlt, labelKey: 'nav.dashboard' },
  { to: '/tenants', icon: faBuilding, labelKey: 'nav.tenants' },
  { to: '/users', icon: faUsersCog, labelKey: 'nav.users' },
];

export default function AdminSidebar() {
  const { t } = useTranslation();
  const { logout } = useAuth();

  return (
    <div className="d-flex flex-column bg-dark text-white p-3" style={{ width: 220 }}>
      <h5 className="mb-4 text-center">{t('appName')}</h5>
      <Nav vertical pills className="flex-grow-1">
        {navItems.map((item) => (
          <NavItem key={item.to}>
            <NavLink
              tag={RouterNavLink}
              to={item.to}
              className="text-white"
            >
              <FontAwesomeIcon icon={item.icon} className="me-2" />
              {t(item.labelKey)}
            </NavLink>
          </NavItem>
        ))}
      </Nav>
      <Button color="outline-light" size="sm" onClick={logout} className="mt-auto">
        <FontAwesomeIcon icon={faSignOutAlt} className="me-1" />
        {t('nav.logout')}
      </Button>
    </div>
  );
}
