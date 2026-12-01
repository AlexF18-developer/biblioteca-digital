import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import LibraryDataProvider from '../context/LibraryDataProvider';
import { useAuth, useLibraryData } from '../hooks/useAppContext';
import { getErrorMessage } from '../services/firestoreService';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import AutoLiberarReservas from './AutoLiberarReservas';

const PAGE_META = {
  '/catalogo': { title: 'Catálogo', subtitle: 'Explora, filtra y presta libros', placeholder: 'Buscar por título, autor, ISBN o editorial…' },
  '/prestamos': { title: 'Préstamos', subtitle: 'Salidas, devoluciones y renovaciones', placeholder: 'Buscar por libro o lector…' },
  '/lectores': { title: 'Lectores', subtitle: 'Socios registrados de la biblioteca', placeholder: 'Buscar por nombre, DNI o correo…' },
  '/categorias': { title: 'Categorías', subtitle: 'Géneros y áreas temáticas', placeholder: 'Buscar categoría…' },
  '/reservas': { title: 'Reservas', subtitle: 'Mostrador: entrega de libros reservados por código', placeholder: 'Buscar por código, libro o lector…' },
  '/dashboard': { title: 'Dashboard', subtitle: 'Resumen de la biblioteca en tiempo real', placeholder: null },
  '/usuarios': { title: 'Usuarios y roles', subtitle: 'Quién puede hacer qué en el sistema', placeholder: 'Buscar por nombre, correo o rol…' },
};

const LECTOR_META = {
  '/catalogo': { title: 'Catálogo', subtitle: 'Explora la colección de la biblioteca', placeholder: 'Buscar por título, autor, ISBN o editorial…' },
  '/prestamos': { title: 'Mis préstamos', subtitle: 'Tus libros prestados y su fecha de devolución', placeholder: 'Buscar por libro…' },
  '/reservas': { title: 'Mis reservas', subtitle: 'Tus códigos para recoger libros en la biblioteca', placeholder: 'Buscar por código o libro…' },
};

function ConnectionBanner() {
  const { error } = useLibraryData();
  const { profileError } = useAuth();
  const problem = error ?? profileError;
  if (!problem) return null;
  return (
    <div className="mx-4 mt-4 flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger sm:mx-8">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        <strong>Problema con Firestore:</strong> {getErrorMessage(problem)}
      </p>
    </div>
  );
}

function LayoutShell() {
  const location = useLocation();
  const { isStaff } = useAuth();
  const [searchByPath, setSearchByPath] = useState({});
  const [mobileOpen, setMobileOpen] = useState(false);

  const meta = (!isStaff && LECTOR_META[location.pathname]) || PAGE_META[location.pathname] || PAGE_META['/catalogo'];
  const search = searchByPath[location.pathname] ?? '';
  const setSearch = (value) => setSearchByPath((current) => ({ ...current, [location.pathname]: value }));

  const outlet = useOutlet({ search });

  return (
    <div className="flex min-h-svh">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          title={meta.title}
          subtitle={meta.subtitle}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={meta.placeholder}
          onOpenMenu={() => setMobileOpen(true)}
        />
        <ConnectionBanner />
        <AutoLiberarReservas />
        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

export default function AppLayout() {
  return (
    <LibraryDataProvider>
      <LayoutShell />
    </LibraryDataProvider>
  );
}
