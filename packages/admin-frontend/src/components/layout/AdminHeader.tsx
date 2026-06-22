import React from 'react';
import { Navbar, NavbarBrand, Nav, NavItem } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUserShield } from '@fortawesome/free-solid-svg-icons';

export default function AdminHeader() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <Navbar color="light" light className="border-bottom px-3">
      <NavbarBrand>{t('appName')}</NavbarBrand>
      <Nav className="align-items-center">
        <NavItem className="d-flex align-items-center">
          <FontAwesomeIcon icon={faUserShield} className="me-2 text-muted" />
          <span className="me-2">{user?.name}</span>
          <small className="text-muted">({user?.role})</small>
        </NavItem>
      </Nav>
    </Navbar>
  );
}
