import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftRight, CalendarPlus, Clock, Plus, Trash2, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import BookCover from '../components/BookCover';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import LoanModal from '../components/LoanModal';
import SeedButton from '../components/SeedButton';
import { useAuth, useLibraryData, useToast } from '../hooks/useAppContext';
import { MAX_RENOVACIONES, eliminarPrestamo, getErrorMessage } from '../services/firestoreService';
import { getCategoriaColor } from '../utils/categoria';
import { daysUntil, formatDate, normalizeText } from '../utils/format';

const ESTADO_STYLES = {
  activo: 'bg-moss-soft text-moss',
  atrasado: 'bg-danger-soft text-danger',
  devuelto: 'bg-paper-2 text-ink-soft',
};

const TABS = [
  { id: 'todos', label: 'Todos' },
  { id: 'activo', label: 'Activos' },
  { id: 'atrasado', label: 'Atrasados' },
  { id: 'devuelto', label: 'Devueltos' },
];

function DueLabel({ prestamo }) {
  if (prestamo.estado === 'devuelto') {
    return <span className="text-xs text-ink-muted">Devuelto {formatDate(prestamo.fechaDevolucion)}</span>;
  }
  const dias = daysUntil(prestamo.fechaLimite);
  if (dias === null) return null;
  if (dias < 0) return <span className="text-xs font-medium text-danger">{Math.abs(dias)} día(s) de atraso</span>;
  if (dias <= 2) return <span className="text-xs font-medium text-amber">Vence en {dias} día(s)</span>;
  return <span className="text-xs text-ink-muted">Vence en {dias} días</span>;
}

export default function Prestamos() {
  const { search } = useOutletContext();
  const { prestamos, librosById, lectoresById, categoriasById, loading } = useLibraryData();
  const toast = useToast();
  const { isStaff, isAdmin } = useAuth();
  const [tab, setTab] = useState('todos');
  const [loanModal, setLoanModal] = useState({ open: false, mode: 'prestar', prestamo: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const counts = useMemo(
    () => prestamos.reduce((acc, p) => ({ ...acc, [p.estado]: (acc[p.estado] ?? 0) + 1 }), { todos: prestamos.length }),
    [prestamos],
  );

  const filtrados = useMemo(() => {
    const term = normalizeText(search);
    return prestamos.filter((p) => {
      if (tab !== 'todos' && p.estado !== tab) return false;
      if (!term) return true;
      const libro = librosById.get(p.libroId);
      const lector = lectoresById.get(p.lectorId);
      return normalizeText(`${libro?.titulo} ${libro?.autor} ${lector?.nombreCompleto} ${lector?.dni}`).includes(term);
    });
  }, [prestamos, tab, search, librosById, lectoresById]);

  const openModal = (mode, prestamo = null) => setLoanModal({ open: true, mode, prestamo });

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await eliminarPrestamo(toDelete.id);
      toast.success('Registro eliminado', 'El préstamo devuelto se eliminó del historial.');
      setToDelete(null);
    } catch (error) {
      toast.error('No se pudo eliminar', getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-full border border-line bg-card p-1">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`relative shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${tab === id ? 'text-paper' : 'text-ink-soft hover:text-ink'}`}
            >
              {tab === id && <motion.span layoutId="loan-tab" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
              <span className="relative">
                {label} <span className="tabular-nums opacity-60">{counts[id] ?? 0}</span>
              </span>
            </button>
          ))}
        </div>
        {isStaff && (
          <button type="button" className="btn-accent" onClick={() => openModal('prestar')}>
            <Plus className="h-4 w-4" /> Nuevo préstamo
          </button>
        )}
      </div>

      {!loading && prestamos.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title={isStaff ? 'Aún no hay préstamos' : 'No tienes préstamos'}
          description={isStaff ? 'Registra un préstamo desde el catálogo o carga los datos de muestra.' : 'Cuando la biblioteca te preste un libro, aparecerá aquí con su fecha de devolución.'}
        >
          <SeedButton variant="accent" />
        </EmptyState>
      ) : !loading && filtrados.length === 0 ? (
        <EmptyState icon={Clock} title="Nada por aquí" description="No hay préstamos que coincidan con este filtro." />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden grid-cols-[2.2fr_1.4fr_1fr_1fr_0.7fr_auto] gap-4 border-b border-line bg-paper/60 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-ink-muted lg:grid">
            <span>Libro</span><span>Lector</span><span>Préstamo</span><span>Límite</span><span>Estado</span><span className="w-[116px] text-right">Acciones</span>
          </div>
          <ul>
            <AnimatePresence initial={false}>
              {filtrados.map((prestamo, index) => {
                const libro = librosById.get(prestamo.libroId);
                const lector = lectoresById.get(prestamo.lectorId);
                const abierto = prestamo.estado !== 'devuelto';
                const sinRenovaciones = (prestamo.renovaciones ?? 0) >= MAX_RENOVACIONES;
                const puedeRenovar = prestamo.estado === 'activo' && !sinRenovaciones;
                const motivoNoRenovar = prestamo.estado !== 'activo'
                  ? 'Un préstamo atrasado no puede renovarse'
                  : `Ya usó las ${MAX_RENOVACIONES} renovaciones permitidas`;
                return (
                  <motion.li
                    key={prestamo.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index * 0.03, 0.3) } }}
                    exit={{ opacity: 0, x: -20 }}
                    className="grid grid-cols-1 gap-3 border-b border-line/60 px-5 py-4 last:border-0 hover:bg-paper/50 lg:grid-cols-[2.2fr_1.4fr_1fr_1fr_0.7fr_auto] lg:items-center lg:gap-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md shadow-sm">
                        <BookCover libro={libro ?? { titulo: 'Libro eliminado' }} color={getCategoriaColor(categoriasById.get(libro?.categoriaId))} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-serif text-base font-semibold text-ink">{libro?.titulo ?? 'Libro eliminado'}</p>
                        <p className="truncate text-xs text-ink-muted">{libro?.autor ?? prestamo.libroId}</p>
                      </div>
                    </div>
                    <div className="min-w-0 text-sm">
                      <p className="truncate font-medium text-ink">{lector?.nombreCompleto ?? 'Lector eliminado'}</p>
                      <p className="truncate text-xs text-ink-muted">{lector?.dni ? `DNI ${lector.dni}` : lector?.correo}</p>
                    </div>
                    <div className="text-sm text-ink-soft">
                      <span className="text-xs text-ink-muted lg:hidden">Préstamo: </span>{formatDate(prestamo.fechaPrestamo)}
                      {prestamo.renovaciones > 0 && <span className="block text-xs text-ink-muted">{prestamo.renovaciones}/{MAX_RENOVACIONES} renovación(es)</span>}
                    </div>
                    <div className="text-sm text-ink">
                      <span className="text-xs text-ink-muted lg:hidden">Límite: </span>{formatDate(prestamo.fechaLimite)}
                      <span className="block"><DueLabel prestamo={prestamo} /></span>
                    </div>
                    <div>
                      <span className={`badge capitalize ${ESTADO_STYLES[prestamo.estado] ?? ESTADO_STYLES.activo}`}>{prestamo.estado}</span>
                    </div>
                    <div className="flex w-full items-center justify-end gap-1 lg:w-[116px]">
                      {!isStaff ? null : abierto ? (
                        <>
                          <button type="button" className="icon-btn" onClick={() => openModal('renovar', prestamo)} disabled={!puedeRenovar} title={puedeRenovar ? 'Renovar +7 días' : motivoNoRenovar} aria-label="Renovar préstamo">
                            <CalendarPlus className="h-4 w-4" />
                          </button>
                          <button type="button" className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => openModal('devolver', prestamo)}>
                            <Undo2 className="h-3.5 w-3.5" /> Devolver
                          </button>
                        </>
                      ) : isAdmin && (
                        <button type="button" className="icon-btn text-danger" onClick={() => setToDelete(prestamo)} title="Eliminar del historial" aria-label="Eliminar del historial">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </div>
      )}

      <LoanModal
        open={loanModal.open}
        mode={loanModal.mode}
        prestamo={loanModal.prestamo}
        onClose={() => setLoanModal((s) => ({ ...s, open: false }))}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        busy={deleting}
        title="Eliminar del historial"
        confirmLabel="Eliminar"
        message="Se eliminará el registro de este préstamo devuelto. El inventario no se ve afectado."
        onConfirm={handleDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
