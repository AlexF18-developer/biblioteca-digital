import { motion } from 'framer-motion';
import { BookOpen } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAppContext';
import { requiresEmailVerification } from '../services/authService';
import VerifyEmailGate from './VerifyEmailGate';

export function FullScreenLoader({ label = 'Abriendo la biblioteca…' }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-paper">
      <motion.div
        animate={{ rotateY: [0, 180, 360] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink text-paper"
      >
        <BookOpen className="h-7 w-7" />
      </motion.div>
      <p className="font-serif text-lg text-ink-soft">{label}</p>
    </div>
  );
}

export default function ProtectedRoute({ children }) {
  const { user, loading, roleLoading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (requiresEmailVerification(user)) return <VerifyEmailGate />;
  if (roleLoading) return <FullScreenLoader label="Cargando tu perfil…" />;
  return children;
}

/**
 * Protege vistas por rol. Es solo navegación: la protección real son las reglas de Firestore
 * (aunque alguien fuerce la URL, el servidor le niega los datos).
 */
export function RoleRoute({ allow, children }) {
  const { rol } = useAuth();
  if (!allow.includes(rol)) return <Navigate to="/catalogo" replace />;
  return children;
}
