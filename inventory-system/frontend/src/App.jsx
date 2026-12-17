import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Inventory from './pages/Inventory';
import Leads from './pages/Leads';
import Sales from './pages/Sales';
import PurchaseOrders from './pages/PurchaseOrders';
import Ledger from './pages/Ledger';
import Analytics from './pages/Analytics';
import SRNDetails from './pages/SRNDetails';
import Customers from './pages/Customers';
import Payments from './pages/Payments';
import Agreements from './pages/Agreements';
import DeviceTracking from './pages/DeviceTracking';
import Maintenance from './pages/Maintenance';
import AWSPanel from './pages/AWSPanel';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename="/inventory-ui">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="leads" element={<Leads />} />
            <Route path="sales" element={<Sales />} />
            <Route path="orders" element={<PurchaseOrders />} />
            <Route path="purchase-history" element={<PurchaseOrders />} />
            <Route path="srn" element={<SRNDetails />} />
            <Route path="customers" element={<Customers />} />
            <Route path="payments" element={<Payments />} />
            <Route path="agreements" element={<Agreements />} />
            <Route path="tracking" element={<DeviceTracking />} />
            <Route path="maintenance" element={<Maintenance />} />
            <Route path="ledger" element={<Ledger />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="aws" element={<AWSPanel />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
