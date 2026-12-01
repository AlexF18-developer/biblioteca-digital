import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftRight, BarChart3, BookOpen, LayoutGrid, Ticket, ShieldCheck, Tags, Users, X } from 'lucide-react';
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth, useLibraryData } from '../hooks/useAppContext';
import { getCategoriaColor } from '../utils/categoria';
import SeedButton from './SeedButton';

// `roles`: quién ve cada opción. La interfaz solo oculta; quien protege los datos son las reglas.
const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3, countKey: null, roles: ['bibliotecario', 'admin'] },
  { to: '/catalogo', label: 'Catálogo', icon: LayoutGrid, countKey: 'libros', roles: ['lector', 'bibliotecario', 'admin'] },
  { to: '/prestamos', label: 'Préstamos', lectorLabel: 'Mis préstamos', icon: ArrowLeftRight, countKey: 'prestamosAbiertos', roles: ['lector', 'bibliotecario', 'admin'] },
  { to: '/reservas', label: 'Reservas', lectorLabel: 'Mis reservas', icon: Ticket, countKey: 'reservasAbiertas', roles: ['lector', 'bibliotecario', 'admin'] },
  { to: '/lectores', label: 'Lectores', icon: Users, countKey: 'lectores', roles: ['bibliotecario', 'admin'] },
  { to: '/categorias', label: 'Categorías', icon: Tags, countKey: 'categorias', roles: ['bibliotecario', 'admin'] },
  { to: '/usuarios', label: 'Usuarios y roles', icon: ShieldCheck, countKey: null, roles: ['admin'] },
];

function Brand() {
  return (
    <Link to="/catalogo" className="flex items-center gap-3 px-2">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-paper">
        <BookOpen className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        <span className="block font-serif text-xl font-semibold text-ink">Books &amp; Pages</span>
        <span className="block text-[11px] uppercase tracking-[0.2em] text-ink-muted">Biblioteca digital</span>
      </span>
    </Link>
  );
}

function SidebarContent({ onNavigate }) {
  const { libros, lectores, prestamos, categorias, reservas } = useLibraryData();
  const { rol, isStaff, isAdmin } = useAuth();
  const navItems = NAV_ITEMS.filter((item) => item.roles.includes(rol ?? 'lector'));
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const activeCategoria = location.pathname === '/catalogo' ? searchParams.get('categoria') : null;

  const counts = {
    libros: libros.length,
    lectores: lectores.length,
    categorias: categorias.length,
    prestamosAbiertos: prestamos.filter((p) => p.estado !== 'devuelto').length,
    reservasAbiertas: reservas.filter((r) => r.estado === 'pendiente' || r.estado === 'vencida').length,
  };
  const categoriasActivas = categorias.filter((c) => c.activo);

  return (
    <div className="flex h-full flex-col gap-8 px-4 py-6">
      <Brand />

      <nav className="flex flex-col gap-1" aria-label="Navegación principal">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted">Menú</p>
        {navItems.map(({ to, label, lectorLabel, icon: Icon, countKey }) => (
          <NavLink key={to} to={to} onClick={onNavigate} className="relative">
            {({ isActive }) => (
              <span
                className={`relative z-10 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'text-paper' : 'text-ink-soft hover:bg-paper-2 hover:text-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute inset-0 -z-10 rounded-xl bg-ink"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  />
                )}
                <Icon className="h-[18px] w-[18px]" />
                <span className="flex-1">{!isStaff && lectorLabel ? lectorLabel : label}</span>
                {countKey && <span className={`text-xs tabular-nums ${isActive ? 'text-paper/70' : 'text-ink-muted'}`}>{counts[countKey]}</span>}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {categoriasActivas.length > 0 && (
        <div className="flex min-h-0 flex-col gap-1">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted">Géneros</p>
          <div className="flex flex-col gap-0.5 overflow-y-auto">
            {categoriasActivas.map((categoria) => {
              const active = activeCategoria === categoria.id;
              return (
                <Link
                  key={categoria.id}
                  to={active ? '/catalogo' : `/catalogo?categoria=${categoria.id}`}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                    active ? 'bg-paper-2 font-medium text-ink' : 'text-ink-soft hover:bg-paper-2/70 hover:text-ink'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getCategoriaColor(categoria) }} />
                  <span className="flex-1 truncate">{categoria.nombre}</span>
                  <span className="text-xs tabular-nums text-ink-muted">{categoria.cantidadLibros ?? 0}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {isAdmin && libros.length === 0 && (
        <div className="mt-auto rounded-2xl border border-dashed border-line bg-paper/60 p-4">
          <p className="font-serif text-base font-semibold text-ink">¿Base vacía?</p>
          <p className="mt-1 mb-3 text-xs leading-relaxed text-ink-soft">Llena Firestore con datos de muestra para probar el sistema al instante.</p>
          <SeedButton className="w-full !px-3 !text-xs" />
        </div>
      )}
    </div>
  );
}

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  return (
    <>
      <aside className="sticky top-0 hidden h-svh w-72 shrink-0 border-r border-line/70 bg-card/60 lg:block">
        <SidebarContent />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div className="fixed inset-0 z-40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-ink/40" onClick={onCloseMobile} aria-hidden="true" />
            <motion.aside
              className="absolute inset-y-0 left-0 w-[85%] max-w-xs overflow-y-auto bg-card shadow-[var(--shadow-lift)]"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            >
              <button type="button" onClick={onCloseMobile} className="icon-btn absolute top-5 right-3" aria-label="Cerrar menú">
                <X className="h-5 w-5" />
              </button>
              <SidebarContent onNavigate={onCloseMobile} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
