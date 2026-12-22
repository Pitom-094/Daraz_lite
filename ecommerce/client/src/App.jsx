import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Login from './pages/Login';
import Register from './pages/Register';
import BankSetup from './pages/BankSetup';
import Home from './pages/Home';
import Products from './pages/Products';
import Orders from './pages/Orders';
import Account from './pages/Account';
import Admin from './pages/Admin';
import Seller from './pages/Seller';
import Delivery from './pages/Delivery';

function homeForRole(user) {
  if (user.role === 'ADMIN') return '/admin';
  if (user.role === 'SELLER') return '/seller';
  if (user.role === 'DELIVERY') return '/delivery';
  return '/';
}

function Protected({ children, requireBank = true, allowedRoles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={homeForRole(user)} replace />;
  }
  if (!allowedRoles && user.role !== 'USER') {
    return <Navigate to={homeForRole(user)} replace />;
  }
  if (requireBank && user.role === 'USER' && !user.bankSetupDone) {
    return <Navigate to="/bank-setup" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/bank-setup"
                element={
                  <Protected requireBank={false}>
                    <BankSetup />
                  </Protected>
                }
              />
              <Route path="/" element={<Home />} />
              <Route
                path="/products"
                element={
                  <Protected>
                    <Products />
                  </Protected>
                }
              />
              <Route
                path="/orders"
                element={
                  <Protected>
                    <Orders />
                  </Protected>
                }
              />
              <Route
                path="/account"
                element={
                  <Protected>
                    <Account />
                  </Protected>
                }
              />
              <Route
                path="/admin"
                element={
                  <Protected requireBank={false} allowedRoles={['ADMIN']}>
                    <Admin />
                  </Protected>
                }
              />
              <Route
                path="/seller"
                element={
                  <Protected requireBank={false} allowedRoles={['SELLER', 'ADMIN']}>
                    <Seller />
                  </Protected>
                }
              />
              <Route
                path="/delivery"
                element={
                  <Protected requireBank={false} allowedRoles={['DELIVERY', 'ADMIN']}>
                    <Delivery />
                  </Protected>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
