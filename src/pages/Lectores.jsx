import { AnimatePresence, motion } from 'framer-motion';
import { Ban, BadgeCheck, Mail, Pencil, Phone, Plus, Trash2, UserRound, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import LectorModal from '../components/LectorModal';
import SeedButton from '../components/SeedButton';
import { useAuth, useLibraryData, useToast } from '../hooks/useAppContext';
import { cambiarEstadoCuenta, eliminarLector, getErrorMessage } from '../services/firestoreService';
import { formatDate, initials, normalizeText } from '../utils/format';
import { fadeUpItem, staggerContainer } from '../utils/motion';

const FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'activo', label: 'Activos' },
  { id: 'sancionado', label: 'Sancionados' },
  { id: 'incompletos', label: 'Datos incompletos' },
];

export default function Lectores() {
  const { search } = useOutletContext();
  const { lectores, loading } = useLibraryData();
  const { user } = useAuth();
  const toast = useToast();
  const [filter, setFilter] = useState('todos');
  const [modal, setModal] = useState({ open: false, lector: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const filtrados = useMemo(() => {
    const term = normalizeText(search);
    return lectores.filter((l) => {
      if (filter === 'incompletos') {
        if (l.dni) return false;
      } else if (filter !== 'todos' && l.estadoCuenta !== filter) return false;
      if (!term) return true;
      return normalizeText(`${l.nombreCompleto} ${l.dni} ${l.correo} ${l.telefono}`).includes(term);
    });
  }, [lectores, filter, search]);

  const toggleEstado = async (lector) => {
    const nuevoEstado = lector.estadoCuenta === 'activo' ? 'sancionado' : 'activo';
    setTogglingId(lector.id);
    try {
      await cambiarEstadoCuenta(lector.id, nuevoEstado);
      toast.info(nuevoEstado === 'activo' ? 'Cuenta reactivada' : 'Cuenta sancionada', lector.nombreCompleto);
    } catch (error) {
      toast.error('No se pudo cambiar el estado', getErrorMessage(error));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await eliminarLector(toDelete.id);
      toast.success('Lector eliminado', toDelete.nombreCompleto);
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
        <div className="flex rounded-full border border-line bg-card p-1">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${filter === id ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn-accent" onClick={() => setModal({ open: true, lector: null })}>
          <Plus className="h-4 w-4" /> Nuevo lector
        </button>
      </div>

      {!loading && lectores.length === 0 ? (
        <EmptyState icon={Users} title="Sin lectores registrados" description="Los usuarios que inician sesión se registran automáticamente; también puedes cargar los datos de muestra.">
          <SeedButton variant="accent" />
        </EmptyState>
      ) : !loading && filtrados.length === 0 ? (
        <EmptyState icon={UserRound} title="Sin coincidencias" description="Ningún lector coincide con la búsqueda." />
      ) : (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtrados.map((lector) => {
              const sancionado = lector.estadoCuenta === 'sancionado';
              const esUsuarioActual = lector.id === user?.uid;
              return (
                <motion.article key={lector.id} layout variants={fadeUpItem} exit="exit" whileHover={{ y: -3 }} className="card flex flex-col gap-4 p-5">
                  <div className="flex items-start gap-3">
                    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-serif text-lg font-semibold ${sancionado ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-accent-dark'}`}>
                      {initials(lector.nombreCompleto)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-lg font-semibold text-ink">{lector.nombreCompleto}</h3>
                      <p className="text-xs text-ink-muted">
                        {lector.dni ? `DNI ${lector.dni}` : 'Registrado con su cuenta'} · desde {formatDate(lector.fechaRegistro)}
                      </p>
                      {!lector.dni && (
                        <button type="button" onClick={() => setModal({ open: true, lector })} className="badge mt-1.5 bg-amber-soft text-amber hover:underline" title="Pide su DNI en el mostrador y regístralo">
                          Completar datos (DNI)
                        </button>
                      )}
                    </div>
                    <span className={`badge ${sancionado ? 'bg-danger-soft text-danger' : 'bg-moss-soft text-moss'}`}>
                      {sancionado ? 'Sancionado' : 'Activo'}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-sm text-ink-soft">
                    <p className="flex items-center gap-2 truncate"><Mail className="h-3.5 w-3.5 shrink-0 text-ink-muted" />{lector.correo || '—'}</p>
                    <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 shrink-0 text-ink-muted" />{lector.telefono || '—'}</p>
                    {lector.direccion && <p className="truncate text-xs text-ink-muted">{lector.direccion}</p>}
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-line/70 pt-3">
                    <p className="text-sm">
                      <span className="font-serif text-xl font-semibold text-ink tabular-nums">{lector.prestamosActivos ?? 0}</span>
                      <span className="ml-1 text-xs text-ink-muted">préstamo(s) activo(s)</span>
                      {esUsuarioActual && <span className="badge ml-2 bg-paper-2 text-ink-soft">Tú</span>}
                    </p>
                    <div className="flex gap-1">
                      <button type="button" className="icon-btn" onClick={() => toggleEstado(lector)} disabled={togglingId === lector.id} title={sancionado ? 'Reactivar cuenta' : 'Sancionar cuenta'} aria-label={sancionado ? 'Reactivar cuenta' : 'Sancionar cuenta'}>
                        {sancionado ? <BadgeCheck className="h-4 w-4 text-moss" /> : <Ban className="h-4 w-4" />}
                      </button>
                      <button type="button" className="icon-btn" onClick={() => setModal({ open: true, lector })} aria-label="Editar lector">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" className="icon-btn text-danger" onClick={() => setToDelete(lector)} aria-label="Eliminar lector">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      <LectorModal open={modal.open} lector={modal.lector} onClose={() => setModal((s) => ({ ...s, open: false }))} />
      <ConfirmDialog
        open={Boolean(toDelete)}
        busy={deleting}
        title="Eliminar lector"
        confirmLabel="Eliminar"
        message={`¿Eliminar a ${toDelete?.nombreCompleto ?? ''}? Solo es posible si no tiene préstamos activos.`}
        onConfirm={handleDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
