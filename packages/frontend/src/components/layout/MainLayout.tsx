import React, { useState, useCallback, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import Footer from './Footer';
import NoConnectionScreen from '../NoConnectionScreen';
import './layout.css';

export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false);
  }, []);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    closeSidebar();
  }, [location.pathname, closeSidebar]);

  return (
    <div className="d-flex vh-100">
      <NoConnectionScreen />
      {sidebarOpen && <div className="sidebar-overlay" onClick={closeSidebar} />}
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />
      <div className="d-flex flex-column flex-grow-1 overflow-hidden">
        <Header onToggleSidebar={toggleSidebar} />
        <main className="flex-grow-1 overflow-auto p-2 p-md-3">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  );
}
