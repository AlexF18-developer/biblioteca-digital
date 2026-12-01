import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { BookCopy, BookOpen, Library, Loader2, Plus, SearchX, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import bannerUrl from '../assets/banner-editorial.svg';
import BookCard from '../components/BookCard';
import BookDetailModal from '../components/BookDetailModal';
import BookModal from '../components/BookModal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import LoanModal from '../components/LoanModal';
import ReservaModal from '../components/ReservaModal';
import SeedButton from '../components/SeedButton';
import { useAuth, useLibraryData, useToast } from '../hooks/useAppContext';
import { DESCRIPCIONES } from '../data/descripciones';
import { completarDescripciones, eliminarLibro, getErrorMessage } from '../services/firestoreService';
import { getCategoriaColor } from '../utils/categoria';
import { normalizeText } from '../utils/format';
import { motivoBloqueoReservas } from '../utils/reservaRules';
import { staggerContainer } from '../utils/motion';

const AVAILABILITY_FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'disponible', label: 'Disponibles' },
  { id: 'agotado', label: 'Agotados' },
];

function Stat({ value, label }) {
  return (
    <div>
      <motion.p
        key={value}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="font-serif text-3xl font-semibold text-ink tabular-nums"
      >
        {value}
      </motion.p>
      <p className="text-xs uppercase tracking-wider text-ink-muted">{label}</p>
    </div>
  );
}

function Hero({ libros, prestamos, isStaff }) {
  const ejemplaresDisponibles = libros.reduce((acc, l) => acc + (l.stockDisponible ?? 0), 0);
  const prestamosAbiertos = prestamos.filter((p) => p.estado !== 'devuelto').length;
  return (
    <section className="relative mb-8 overflow-hidden rounded-3xl border border-line/70 bg-gradient-to-br from-card via-paper to-paper-2 p-6 sm:p-10">
      <div className="relative z-10 max-w-lg">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent-dark">
          <BookOpen className="h-3.5 w-3.5" /> Colección curada
        </p>
        <h2 className="text-3xl leading-tight font-semibold text-ink sm:text-5xl">
          Historias que <em className="text-accent">esperan</em> ser leídas.
        </h2>
        <p className="mt-3 text-sm text-ink-soft sm:text-base">
          {isStaff
            ? 'Gestiona el catálogo, presta ejemplares y controla el stock en tiempo real.'
            : 'Consulta qué libros hay disponibles y revisa tus préstamos.'}
        </p>
        <div className="mt-6 flex gap-8">
          <Stat value={libros.length} label="Títulos" />
          <Stat value={ejemplaresDisponibles} label="Disponibles" />
          <Stat value={prestamosAbiertos} label={isStaff ? 'En préstamo' : 'Mis préstamos'} />
        </div>
      </div>
      <motion.img
        src={bannerUrl}
        alt=""
        aria-hidden="true"
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute -right-10 bottom-0 hidden w-[52%] max-w-xl md:block"
      />
    </section>
  );
}

export default function Catalogo() {
  const { search } = useOutletContext();
  const { libros, librosById, prestamos, reservas, lectores, categorias, categoriasById, loading } = useLibraryData();
  const toast = useToast();
  const { isStaff } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoriaFiltro = searchParams.get('categoria') ?? 'todas';
  const [disponibilidad, setDisponibilidad] = useState('todos');

  const [bookModal, setBookModal] = useState({ open: false, libro: null });
  const [loanModal, setLoanModal] = useState({ open: false, libro: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  // Se guarda el id (no el objeto) para que el detalle y la reserva reflejen el stock en vivo.
  const [detalleId, setDetalleId] = useState(null);
  const [reservaLibroId, setReservaLibroId] = useState(null);
  const [completando, setCompletando] = useState(false);

  // Lector: su reserva pendiente por libro (las reglas solo le entregan las suyas).
  const reservaPorLibro = useMemo(
    () => new Map(reservas.filter((r) => r.estado === 'pendiente' || r.estado === 'vencida').map((r) => [r.libroId, r])),
    [reservas],
  );
  const bloqueoReservas = !isStaff && lectores[0] ? motivoBloqueoReservas(lectores[0]) : null;
  const sinDescripcion = libros.filter((l) => DESCRIPCIONES[l.id] && !l.descripcion).length;
  const detalle = detalleId ? librosById.get(detalleId) : null;
  const libroReserva = reservaLibroId ? librosById.get(reservaLibroId) : null;

  const handleCompletar = async () => {
    setCompletando(true);
    try {
      const total = await completarDescripciones(libros);
      toast.success('Descripciones agregadas', `${total} libro(s) ahora tienen descripción.`);
    } catch (error) {
      toast.error('No se pudieron agregar', getErrorMessage(error));
    } finally {
      setCompletando(false);
    }
  };

  const categoriasActivas = categorias.filter((c) => c.activo);
  const categoriasActivasIds = new Set(categoriasActivas.map((c) => c.id));

  const librosFiltrados = useMemo(() => {
    const term = normalizeText(search);
    return libros.filter((libro) => {
      if (categoriaFiltro !== 'todas' && libro.categoriaId !== categoriaFiltro) return false;
      if (disponibilidad !== 'todos' && libro.estado !== disponibilidad) return false;
      if (!term) return true;
      return normalizeText(`${libro.titulo} ${libro.autor} ${libro.isbn} ${libro.editorial} ${libro.descripcion ?? ''}`).includes(term);
    });
  }, [libros, categoriaFiltro, disponibilidad, search]);

  const setCategoria = (id) => {
    if (id === 'todas') setSearchParams({});
    else setSearchParams({ categoria: id });
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await eliminarLibro(toDelete.id);
      toast.success('Libro eliminado', `"${toDelete.titulo}" se retiró del catálogo.`);
      setToDelete(null);
    } catch (error) {
      toast.error('No se pudo eliminar', getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Hero libros={libros} prestamos={prestamos} isStaff={isStaff} />

      {bloqueoReservas && (
        <p className="mb-6 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          <strong>Reservas bloqueadas.</strong> {bloqueoReservas}
        </p>
      )}

      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <LayoutGroup id="category-filter">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Filtrar por categoría">
            {[{ id: 'todas', nombre: 'Todas' }, ...categoriasActivas].map((categoria) => {
              const active = categoriaFiltro === categoria.id;
              return (
                <button
                  key={categoria.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoria(categoria.id)}
                  className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${active ? 'text-paper' : 'text-ink-soft hover:text-ink'}`}
                >
                  {active && <motion.span layoutId="category-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                  <span className="relative flex items-center gap-2">
                    {categoria.id !== 'todas' && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: getCategoriaColor(categoria) }} />}
                    {categoria.nombre}
                  </span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-line bg-card p-1">
            {AVAILABILITY_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setDisponibilidad(filter.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${disponibilidad === filter.id ? 'bg-paper-2 text-ink' : 'text-ink-muted hover:text-ink'}`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          {isStaff && sinDescripcion > 0 && (
            <button type="button" className="btn-ghost shrink-0" onClick={handleCompletar} disabled={completando} title="Agrega la descripción a los libros de muestra que aún no la tienen">
              {completando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Completar descripciones ({sinDescripcion})
            </button>
          )}
          {isStaff && (
            <button type="button" className="btn-accent shrink-0" onClick={() => setBookModal({ open: true, libro: null })} disabled={categorias.length === 0} title={categorias.length === 0 ? 'Crea primero una categoría' : undefined}>
              <Plus className="h-4 w-4" /> Nuevo libro
            </button>
          )}
        </div>
      </div>

      {categoriaFiltro !== 'todas' && !categoriasActivasIds.has(categoriaFiltro) && !loading && (
        <p className="mb-4 text-sm text-ink-muted">La categoría seleccionada está oculta o no existe.</p>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 2xl:grid-cols-5 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-line/70 bg-card">
              <div className="aspect-[2/3] bg-paper-2" />
              <div className="space-y-2 p-4"><div className="h-4 w-3/4 rounded bg-paper-2" /><div className="h-3 w-1/2 rounded bg-paper-2" /></div>
            </div>
          ))}
        </div>
      ) : libros.length === 0 ? (
        <EmptyState
          icon={Library}
          title={isStaff ? 'Tu biblioteca está vacía' : 'Aún no hay libros en el catálogo'}
          description={isStaff ? 'Carga los datos iniciales para ver el sistema en acción, o crea una categoría y registra tu primer libro.' : 'Vuelve pronto: el personal de la biblioteca está registrando la colección.'}
        >
          <SeedButton variant="accent" />
        </EmptyState>
      ) : librosFiltrados.length === 0 ? (
        <EmptyState icon={SearchX} title="Sin resultados" description="Ningún libro coincide con la búsqueda o los filtros seleccionados." />
      ) : (
        <>
          <p className="mb-4 flex items-center gap-2 text-sm text-ink-muted">
            <BookCopy className="h-4 w-4" /> {librosFiltrados.length} título(s)
          </p>
          <motion.div
            key={`${categoriaFiltro}-${disponibilidad}`}
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
          >
            <AnimatePresence mode="popLayout">
              {librosFiltrados.map((libro) => (
                <BookCard
                  key={libro.id}
                  libro={libro}
                  categoria={categoriasById.get(libro.categoriaId)}
                  onLend={(l) => setLoanModal({ open: true, libro: l })}
                  onEdit={(l) => setBookModal({ open: true, libro: l })}
                  onDelete={setToDelete}
                  onOpen={(l) => setDetalleId(l.id)}
                  onReserve={(l) => setReservaLibroId(l.id)}
                  reservaPendiente={isStaff ? null : reservaPorLibro.get(libro.id)}
                  canManage={isStaff}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        </>
      )}

      <BookModal open={bookModal.open} libro={bookModal.libro} onClose={() => setBookModal((s) => ({ ...s, open: false }))} />
      <LoanModal open={loanModal.open} mode="prestar" libro={loanModal.libro} onClose={() => setLoanModal((s) => ({ ...s, open: false }))} />
      <BookDetailModal
        open={Boolean(detalle)}
        libro={detalle}
        categoria={detalle ? categoriasById.get(detalle.categoriaId) : null}
        onClose={() => setDetalleId(null)}
        footer={detalle && (
          <>
            <button type="button" className="btn-ghost" onClick={() => setDetalleId(null)}>Cerrar</button>
            {isStaff ? (
              <button type="button" className="btn-primary" disabled={(detalle.stockDisponible ?? 0) <= 0} onClick={() => { setDetalleId(null); setLoanModal({ open: true, libro: detalle }); }}>
                Prestar
              </button>
            ) : (
              <button type="button" className="btn-accent" disabled={!reservaPorLibro.get(detalle.id) && (detalle.stockDisponible ?? 0) <= 0} onClick={() => { setDetalleId(null); setReservaLibroId(detalle.id); }}>
                {reservaPorLibro.get(detalle.id) ? 'Ver mi reserva' : 'Reservar'}
              </button>
            )}
          </>
        )}
      />
      <ReservaModal
        open={Boolean(libroReserva)}
        libro={libroReserva}
        reserva={libroReserva ? reservaPorLibro.get(libroReserva.id) : null}
        onClose={() => setReservaLibroId(null)}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        busy={deleting}
        title="Eliminar libro"
        confirmLabel="Eliminar"
        message={`¿Seguro que deseas eliminar "${toDelete?.titulo ?? ''}"? Esta acción no se puede deshacer.`}
        onConfirm={handleDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
