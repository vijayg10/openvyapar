import React from 'react';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AdminSidebar from './AdminSidebar';
import AdminHeader from './AdminHeader';

export default function AdminLayout() {
  const { t } = useTranslation();

  return (
    <div className="d-flex vh-100">
      <AdminSidebar />
      <div className="d-flex flex-column flex-grow-1 overflow-hidden">
        <AdminHeader />
        <main className="flex-grow-1 overflow-auto p-3">
          <Outlet />
        </main>
        <footer className="bg-light border-top text-center py-2 text-muted small">
          {t('appName')} &copy; {new Date().getFullYear()}
        </footer>
      </div>
    </div>
  );
}
