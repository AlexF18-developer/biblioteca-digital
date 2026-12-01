import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import ProtectedRoute, { RoleRoute } from './components/ProtectedRoute';
import Catalogo from './pages/Catalogo';
import Categorias from './pages/Categorias';
import Lectores from './pages/Lectores';
import Login from './pages/Login';
import Prestamos from './pages/Prestamos';
import Usuarios from './pages/Usuarios';

const STAFF = ['bibliotecario', 'admin'];
const ADMIN = ['admin'];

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
        <Route index element={<Navigate to="/catalogo" replace />} />
        <Route path="/catalogo" element={<Catalogo />} />
        <Route path="/prestamos" element={<Prestamos />} />
        <Route path="/lectores" element={<RoleRoute allow={STAFF}><Lectores /></RoleRoute>} />
        <Route path="/categorias" element={<RoleRoute allow={STAFF}><Categorias /></RoleRoute>} />
        <Route path="/usuarios" element={<RoleRoute allow={ADMIN}><Usuarios /></RoleRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/catalogo" replace />} />
    </Routes>
  );
}
