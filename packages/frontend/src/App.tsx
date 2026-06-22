import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { BranchProvider } from './context/BranchContext';
import { OfflineProvider } from './context/OfflineContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import POSPage from './pages/pos/POSPage';
import ProductListPage from './pages/products/ProductListPage';
import ProductFormPage from './pages/products/ProductFormPage';
import ProductVariantsPage from './pages/products/ProductVariantsPage';
import CategoryPage from './pages/categories/CategoryPage';
import InventoryPage from './pages/inventory/InventoryPage';
import LowStockPage from './pages/inventory/LowStockPage';
import CustomerListPage from './pages/customers/CustomerListPage';
import CustomerFormPage from './pages/customers/CustomerFormPage';
import CustomerDetailPage from './pages/customers/CustomerDetailPage';
import SalesListPage from './pages/sales/SalesListPage';
import SaleDetailPage from './pages/sales/SaleDetailPage';
import RefundListPage from './pages/refunds/RefundListPage';
import SalesReportPage from './pages/reports/SalesReportPage';
import ProductReportPage from './pages/reports/ProductReportPage';
import TaxReportPage from './pages/reports/TaxReportPage';
import InventoryReportPage from './pages/reports/InventoryReportPage';
import CashierReportPage from './pages/reports/CashierReportPage';
import UserManagementPage from './pages/UserManagementPage';
import AuditTrailPage from './pages/audit/AuditTrailPage';
import SettingsPage from './pages/SettingsPage';
import ProfilePage from './pages/ProfilePage';

// Phase 2 pages - lazy loaded
const BranchListPage = lazy(() => import('./pages/BranchListPage'));
const BranchFormPage = lazy(() => import('./pages/BranchFormPage'));
const StockTransferPage = lazy(() => import('./pages/StockTransferPage'));
const StockTransferHistoryPage = lazy(() => import('./pages/StockTransferHistoryPage'));
const ConsolidatedDashboardPage = lazy(() => import('./pages/ConsolidatedDashboardPage'));
const SyncConflictsPage = lazy(() => import('./pages/SyncConflictsPage'));
const PrinterSettingsPage = lazy(() => import('./pages/PrinterSettingsPage'));
const PaymentGatewaySettingsPage = lazy(() => import('./pages/PaymentGatewaySettingsPage'));

function LazyFallback() {
  return <div className="d-flex justify-content-center align-items-center p-5"><div className="spinner-border" /></div>;
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <BranchProvider>
          <OfflineProvider>
          <BrowserRouter>
            <Suspense fallback={<LazyFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route element={<ProtectedRoute />}>
                  <Route element={<MainLayout />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/dashboard/consolidated" element={<ConsolidatedDashboardPage />} />
                    <Route path="/pos" element={<POSPage />} />
                    <Route path="/products" element={<ProductListPage />} />
                    <Route path="/products/new" element={<ProductFormPage />} />
                    <Route path="/products/:id/edit" element={<ProductFormPage />} />
                    <Route path="/products/:id/variants" element={<ProductVariantsPage />} />
                    <Route path="/categories" element={<CategoryPage />} />
                    <Route path="/inventory" element={<InventoryPage />} />
                    <Route path="/inventory/low-stock" element={<LowStockPage />} />
                    <Route path="/customers" element={<CustomerListPage />} />
                    <Route path="/customers/new" element={<CustomerFormPage />} />
                    <Route path="/customers/:id" element={<CustomerDetailPage />} />
                    <Route path="/customers/:id/edit" element={<CustomerFormPage />} />
                    <Route path="/sales" element={<SalesListPage />} />
                    <Route path="/sales/:id" element={<SaleDetailPage />} />
                    <Route path="/refunds" element={<RefundListPage />} />
                    <Route path="/reports/sales" element={<SalesReportPage />} />
                    <Route path="/reports/products" element={<ProductReportPage />} />
                    <Route path="/reports/tax" element={<TaxReportPage />} />
                    <Route path="/reports/inventory" element={<InventoryReportPage />} />
                    <Route path="/reports/cashiers" element={<CashierReportPage />} />
                    {/* Phase 2: Branch Management */}
                    <Route path="/branches" element={<BranchListPage />} />
                    <Route path="/branches/new" element={<BranchFormPage />} />
                    <Route path="/branches/:id/edit" element={<BranchFormPage />} />
                    <Route path="/stock-transfers" element={<StockTransferHistoryPage />} />
                    <Route path="/stock-transfers/new" element={<StockTransferPage />} />
                    {/* Phase 2: Offline Sync */}
                    <Route path="/sync/conflicts" element={<SyncConflictsPage />} />
                    {/* Phase 2: Printer & Payments */}
                    <Route path="/settings/printer" element={<PrinterSettingsPage />} />
                    <Route path="/settings/payment-gateway" element={<PaymentGatewaySettingsPage />} />
                    {/* Existing */}
                    <Route path="/users" element={<UserManagementPage />} />
                    <Route path="/audit" element={<AuditTrailPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  </Route>
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
          </OfflineProvider>
        </BranchProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
