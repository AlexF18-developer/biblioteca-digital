import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Menu, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth, useToast } from '../hooks/useAppContext';
import { ROLE_LABELS, getAuthErrorMessage } from '../services/authService';
import { initials } from '../utils/format';

function UserMenu() {
  const { user, logout, rol } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClick = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const displayName = user?.displayName || user?.email || user?.phoneNumber || 'Usuario';
  const provider = user?.providerData?.[0]?.providerId ?? 'password';

  const handleLogout = async () => {
    try {
      await logout();
      toast.info('Sesión cerrada', 'Vuelve pronto a Books & Pages.');
    } catch (error) {
      toast.error('No se pudo cerrar sesión', getAuthErrorMessage(error));
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full border border-line bg-card p-1 pr-3 transition hover:bg-paper-2"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {user?.photoURL ? (
          <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white">
            {initials(displayName)}
          </span>
        )}
        <span className="hidden max-w-[140px] truncate text-sm font-medium text-ink sm:block">{displayName}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 z-30 mt-2 w-64 origin-top-right rounded-2xl border border-line bg-card p-2 shadow-[var(--shadow-lift)]"
          >
            <div className="px-3 py-2">
              <p className="truncate text-sm font-semibold text-ink">{displayName}</p>
              <p className="truncate text-xs text-ink-muted">Acceso vía {provider}</p>
              {rol && <span className="badge mt-2 bg-accent-soft text-accent-dark">Rol: {ROLE_LABELS[rol] ?? rol}</span>}
            </div>
            <div className="my-1 h-px bg-line" />
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-danger transition hover:bg-danger-soft"
            >
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Navbar({ title, subtitle, search, onSearchChange, searchPlaceholder, onOpenMenu }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md">
      <div className="flex items-center gap-3 px-4 py-3 sm:px-8 sm:py-4">
        <button type="button" onClick={onOpenMenu} className="icon-btn lg:hidden" aria-label="Abrir menú">
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden min-w-0 md:block">
          <AnimatePresence mode="wait">
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <h1 className="truncate text-2xl font-semibold text-ink">{title}</h1>
              {subtitle && <p className="truncate text-xs text-ink-muted">{subtitle}</p>}
            </motion.div>
          </AnimatePresence>
        </div>

        {searchPlaceholder ? (
        <div className="relative ml-auto w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            className="input rounded-full !pl-10 !pr-9"
            aria-label="Buscar"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-paper-2"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        ) : (
          <div className="ml-auto" />
        )}

        <UserMenu />
      </div>
    </header>
  );
}
