import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AdminAppsPage } from './pages/AdminAppsPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AppDetailPage } from './pages/AppDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { EmbeddedAppPage } from './pages/EmbeddedAppPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { RunAppPage } from './pages/RunAppPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/app/:slug" element={<AppDetailPage />} />
          <Route path="/run/:slug" element={<RunAppPage />} />
          <Route path="/checkout/:slug" element={<CheckoutPage />} />
          <Route path="/dashboard/library" element={<LibraryPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/apps" element={<AdminAppsPage />} />
          <Route path="/embedded-app/:slug" element={<EmbeddedAppPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
