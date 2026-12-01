import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import ProtectedRoute, { RoleRoute } from './components/ProtectedRoute';
import { useAuth } from './hooks/useAppContext';
import Catalogo from './pages/Catalogo';
import Categorias from './pages/Categorias';
import Dashboard from './pages/Dashboard';
import Lectores from './pages/Lectores';
import Login from './pages/Login';
import Prestamos from './pages/Prestamos';
import Reservas from './pages/Reservas';
import Usuarios from './pages/Usuarios';

const STAFF = ['bibliotecario', 'admin'];
const ADMIN = ['admin'];

/** Inicio según el rol: el personal entra al dashboard; el lector, al catálogo. */
function HomeRedirect() {
  const { isStaff } = useAuth();
  return <Navigate to={isStaff ? '/dashboard' : '/catalogo'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />
        <Route path="/dashboard" element={<RoleRoute allow={STAFF}><Dashboard /></RoleRoute>} />
        <Route path="/catalogo" element={<Catalogo />} />
        <Route path="/prestamos" element={<Prestamos />} />
        <Route path="/reservas" element={<Reservas />} />
        <Route path="/lectores" element={<RoleRoute allow={STAFF}><Lectores /></RoleRoute>} />
        <Route path="/categorias" element={<RoleRoute allow={STAFF}><Categorias /></RoleRoute>} />
        <Route path="/usuarios" element={<RoleRoute allow={ADMIN}><Usuarios /></RoleRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/catalogo" replace />} />
    </Routes>
  );
}
