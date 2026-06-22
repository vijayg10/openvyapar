import React from 'react';
import { Navbar, NavbarBrand, Nav, NavItem, Button, Badge } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import BranchSelector from '../BranchSelector';
import OfflineIndicator from '../OfflineIndicator';
import LanguageToggle from '../LanguageToggle';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSignOutAlt, faMoon, faSun, faBars, faUser } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router-dom';

interface HeaderProps {
  onToggleSidebar: () => void;
}

export default function Header({ onToggleSidebar }: HeaderProps) {
  const { t } = useTranslation();
  const { user, tenant, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <Navbar light className="bg-white border-bottom px-2 px-md-3 py-2">
      <div className="d-flex align-items-center me-auto">
        <Button
          color="link"
          className="d-md-none me-2 p-1 text-dark"
          onClick={onToggleSidebar}
          aria-label="Toggle menu"
        >
          <FontAwesomeIcon icon={faBars} size="lg" />
        </Button>
        <NavbarBrand className="mb-0 fw-bold text-dark">
          {tenant?.name}
        </NavbarBrand>
      </div>
      <Nav className="align-items-center flex-nowrap gap-1">
        <NavItem className="d-flex align-items-center me-1">
          <OfflineIndicator />
        </NavItem>
        <NavItem className="d-none d-sm-flex align-items-center">
          <BranchSelector />
        </NavItem>
        <NavItem className="d-none d-sm-flex align-items-center me-2">
          <Link to="/profile" className="d-flex align-items-center text-decoration-none text-dark">
            <span className="bg-light rounded-circle d-inline-flex align-items-center justify-content-center me-2" style={{ width: 32, height: 32 }}>
              <FontAwesomeIcon icon={faUser} className="text-muted" size="sm" />
            </span>
            <span className="small fw-semibold">{user?.name}</span>
          </Link>
        </NavItem>
        <NavItem className="d-none d-sm-block me-1">
          <Badge color="info" pill className="text-uppercase" style={{ fontSize: 10 }}>
            {user?.role}
          </Badge>
        </NavItem>
        <NavItem className="d-none d-sm-flex align-items-center">
          <LanguageToggle />
        </NavItem>
        <NavItem>
          <Button color="link" size="sm" className="text-dark" onClick={toggleTheme} title="Toggle theme">
            <FontAwesomeIcon icon={theme === 'light' ? faMoon : faSun} />
          </Button>
        </NavItem>
        <NavItem>
          <Button color="outline-danger" size="sm" onClick={logout}>
            <FontAwesomeIcon icon={faSignOutAlt} className="me-1" />
            <span className="d-none d-sm-inline">{t('nav.logout')}</span>
          </Button>
        </NavItem>
      </Nav>
    </Navbar>
  );
}
