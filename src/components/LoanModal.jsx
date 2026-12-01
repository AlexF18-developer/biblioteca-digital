import { motion } from 'framer-motion';
import { ArrowRight, BookMarked, CalendarPlus, Loader2, Search, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLibraryData, useToast } from '../hooks/useAppContext';
import {
  DIAS_PRESTAMO_DEFAULT,
  DIAS_RENOVACION,
  MAX_PRESTAMOS_POR_LECTOR,
  MAX_RENOVACIONES,
  getErrorMessage,
  registrarDevolucion,
  registrarPrestamo,
  renovarPrestamo,
} from '../services/firestoreService';
import { getCategoriaColor } from '../utils/categoria';
import { addDays, daysUntil, formatDate, initials, normalizeText, toDate } from '../utils/format';
import BookCover from './BookCover';
import Modal from './Modal';

const DURATION_OPTIONS = [7, 14, 21, 30];

const MODE_CONFIG = {
  prestar: { title: 'Registrar préstamo', icon: BookMarked, cta: 'Confirmar préstamo', button: 'btn-accent' },
  devolver: { title: 'Registrar devolución', icon: Undo2, cta: 'Confirmar devolución', button: 'btn-primary' },
  renovar: { title: 'Renovar préstamo', icon: CalendarPlus, cta: `Renovar +${DIAS_RENOVACION} días`, button: 'btn-primary' },
};

function BookSummary({ libro, categoria }) {
  if (!libro) return null;
  return (
    <div className="flex gap-4 rounded-2xl border border-line bg-paper/60 p-3">
      <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg shadow-sm">
        <BookCover libro={libro} color={getCategoriaColor(categoria)} />
      </div>
      <div className="min-w-0 py-1">
        <p className="line-clamp-2 font-serif text-lg leading-snug font-semibold text-ink">{libro.titulo}</p>
        <p className="truncate text-sm text-ink-soft">{libro.autor}</p>
        <p className="mt-1 text-xs text-ink-muted">
          {libro.stockDisponible} de {libro.stockTotal} disponibles · ISBN {libro.isbn}
        </p>
      </div>
    </div>
  );
}

function LectorPicker({ lectores, value, onChange }) {
  const [filter, setFilter] = useState('');
  const filtered = useMemo(() => {
    const term = normalizeText(filter);
    if (!term) return lectores;
    return lectores.filter((l) => normalizeText(`${l.nombreCompleto} ${l.dni} ${l.correo}`).includes(term));
  }, [lectores, filter]);

  return (
    <div>
      <span className="label">Lector</span>
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input className="input !pl-9" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar por nombre, DNI o correo" />
      </div>
      <div className="max-h-52 overflow-y-auto rounded-xl border border-line" role="listbox">
        {filtered.length === 0 && <p className="p-4 text-center text-sm text-ink-muted">Sin coincidencias.</p>}
        {filtered.map((lector) => {
          const sancionado = lector.estadoCuenta !== 'activo';
          const enLimite = (lector.prestamosActivos ?? 0) >= MAX_PRESTAMOS_POR_LECTOR;
          const sinDni = !lector.dni;
          const bloqueado = sancionado || enLimite || sinDni;
          const selected = value === lector.id;
          return (
            <button
              key={lector.id}
              type="button"
              role="option"
              aria-selected={selected}
              disabled={bloqueado}
              title={enLimite && !sancionado ? `Tiene ${MAX_PRESTAMOS_POR_LECTOR} préstamos activos (máximo)` : undefined}
              onClick={() => onChange(lector.id)}
              className={`flex w-full items-center gap-3 border-b border-line/60 px-3 py-2.5 text-left last:border-0 transition ${
                selected ? 'bg-accent-soft' : 'hover:bg-paper-2'
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${selected ? 'bg-accent text-white' : 'bg-paper-2 text-ink-soft'}`}>
                {initials(lector.nombreCompleto)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{lector.nombreCompleto}</span>
                <span className="block truncate text-xs text-ink-muted">
                  {lector.dni ? `DNI ${lector.dni}` : lector.correo || 'Sin datos'} · {lector.prestamosActivos ?? 0} activo(s)
                </span>
              </span>
              {sancionado && <span className="badge bg-danger-soft text-danger">Sancionado</span>}
              {!sancionado && enLimite && <span className="badge bg-paper-2 text-ink-soft">Límite</span>}
              {!sancionado && !enLimite && sinDni && <span className="badge bg-amber-soft text-amber" title="Completa su DNI en Lectores">Sin DNI</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PrestarForm({ libroInicial, observaciones, setObservaciones, state, setState }) {
  const { libros, lectores, categoriasById, librosById } = useLibraryData();
  const disponibles = libros.filter((l) => (l.stockDisponible ?? 0) > 0);
  const libro = librosById.get(state.libroId) ?? libroInicial;
  const [openedAt] = useState(() => new Date());
  const fechaLimite = addDays(openedAt, Number(state.dias) || 0);

  return (
    <div className="flex flex-col gap-5">
      {libroInicial ? (
        <BookSummary libro={libro} categoria={categoriasById.get(libro?.categoriaId)} />
      ) : (
        <label className="block">
          <span className="label">Libro</span>
          <select className="input" value={state.libroId} onChange={(e) => setState((s) => ({ ...s, libroId: e.target.value }))}>
            <option value="">Selecciona un libro disponible…</option>
            {disponibles.map((l) => (
              <option key={l.id} value={l.id}>{l.titulo} — {l.autor} ({l.stockDisponible} disp.)</option>
            ))}
          </select>
          {libro && !libroInicial && <div className="mt-3"><BookSummary libro={libro} categoria={categoriasById.get(libro.categoriaId)} /></div>}
        </label>
      )}

      <LectorPicker lectores={lectores} value={state.lectorId} onChange={(lectorId) => setState((s) => ({ ...s, lectorId }))} />

      <div>
        <span className="label">Duración del préstamo</span>
        <div className="flex flex-wrap items-center gap-2">
          {DURATION_OPTIONS.map((dias) => (
            <button
              key={dias}
              type="button"
              onClick={() => setState((s) => ({ ...s, dias }))}
              className={`relative rounded-full px-4 py-1.5 text-sm font-medium transition ${Number(state.dias) === dias ? 'text-white' : 'bg-paper-2 text-ink-soft hover:text-ink'}`}
            >
              {Number(state.dias) === dias && <motion.span layoutId="loan-duration" className="absolute inset-0 rounded-full bg-ink" />}
              <span className="relative">{dias} días</span>
            </button>
          ))}
          <span className="ml-auto text-sm text-ink-soft">
            Vence el <strong className="text-ink">{formatDate(fechaLimite)}</strong>
          </span>
        </div>
      </div>

      <label className="block">
        <span className="label">Observaciones de entrega</span>
        <textarea className="input min-h-20 resize-y" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Estado físico del ejemplar, notas…" maxLength={500} />
      </label>
    </div>
  );
}

function PrestamoSummary({ prestamo, mode }) {
  const { librosById, lectoresById, categoriasById } = useLibraryData();
  const libro = librosById.get(prestamo.libroId);
  const lector = lectoresById.get(prestamo.lectorId);
  const dias = daysUntil(prestamo.fechaLimite);
  const fechaLimiteActual = toDate(prestamo.fechaLimite);
  const nuevaFecha = fechaLimiteActual ? addDays(fechaLimiteActual, DIAS_RENOVACION) : null;

  return (
    <div className="flex flex-col gap-4">
      <BookSummary libro={libro ?? { titulo: 'Libro eliminado', autor: prestamo.libroId }} categoria={categoriasById.get(libro?.categoriaId)} />
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-paper-2/70 p-3">
          <dt className="text-xs text-ink-muted">Lector</dt>
          <dd className="font-medium text-ink">{lector?.nombreCompleto ?? 'Lector eliminado'}</dd>
        </div>
        <div className="rounded-xl bg-paper-2/70 p-3">
          <dt className="text-xs text-ink-muted">Prestado el</dt>
          <dd className="font-medium text-ink">{formatDate(prestamo.fechaPrestamo)}</dd>
        </div>
        <div className="rounded-xl bg-paper-2/70 p-3">
          <dt className="text-xs text-ink-muted">Fecha límite</dt>
          <dd className={`font-medium ${dias !== null && dias < 0 ? 'text-danger' : 'text-ink'}`}>
            {formatDate(prestamo.fechaLimite)}
            {dias !== null && dias < 0 && <span className="block text-xs">{Math.abs(dias)} día(s) de atraso</span>}
          </dd>
        </div>
        <div className="rounded-xl bg-paper-2/70 p-3">
          <dt className="text-xs text-ink-muted">Renovaciones</dt>
          <dd className="font-medium text-ink">{prestamo.renovaciones ?? 0} de {MAX_RENOVACIONES}</dd>
        </div>
      </dl>
      {mode === 'renovar' && (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-dashed border-accent/40 bg-accent-soft/50 p-4 text-sm">
          <span className="text-ink-soft line-through">{formatDate(prestamo.fechaLimite)}</span>
          <ArrowRight className="h-4 w-4 text-accent" />
          <span className="font-semibold text-ink">{nuevaFecha ? formatDate(nuevaFecha) : '—'}</span>
        </div>
      )}
      {prestamo.observaciones && (
        <p className="rounded-xl border border-line px-3 py-2 text-xs text-ink-soft">
          <strong className="text-ink">Notas:</strong> {prestamo.observaciones}
        </p>
      )}
    </div>
  );
}

function LoanModalBody({ mode, libro, prestamo, onClose, busy, setBusy }) {
  const toast = useToast();
  const { librosById, lectoresById } = useLibraryData();
  const [observaciones, setObservaciones] = useState('');
  const [state, setState] = useState({ libroId: libro?.id ?? '', lectorId: '', dias: DIAS_PRESTAMO_DEFAULT });
  const [formError, setFormError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setFormError('');
    try {
      setBusy(true);
      if (mode === 'prestar') {
        if (!state.libroId) throw new Error('Selecciona un libro.');
        if (!state.lectorId) throw new Error('Selecciona un lector.');
        await registrarPrestamo({ libroId: state.libroId, lectorId: state.lectorId, diasPrestamo: state.dias, observaciones });
        toast.success('Préstamo registrado', `"${librosById.get(state.libroId)?.titulo}" para ${lectoresById.get(state.lectorId)?.nombreCompleto}.`);
      } else if (mode === 'devolver') {
        await registrarDevolucion(prestamo.id, observaciones);
        toast.success('Devolución registrada', 'El ejemplar volvió al inventario.');
      } else {
        await renovarPrestamo(prestamo.id);
        toast.success('Préstamo renovado', `Se amplió la fecha límite ${DIAS_RENOVACION} días.`);
      }
      onClose();
    } catch (error) {
      const message = getErrorMessage(error);
      setFormError(message);
      toast.error('Operación no completada', message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form id="loan-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {mode === 'prestar' ? (
        <PrestarForm libroInicial={libro} observaciones={observaciones} setObservaciones={setObservaciones} state={state} setState={setState} />
      ) : (
        <>
          <PrestamoSummary prestamo={prestamo} mode={mode} />
          {mode === 'devolver' && (
            <label className="block">
              <span className="label">Observaciones de recepción</span>
              <textarea className="input min-h-20 resize-y" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="¿En qué estado se recibe el libro?" maxLength={500} />
            </label>
          )}
        </>
      )}
      {formError && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{formError}</p>}
    </form>
  );
}

/** Modal de préstamo / devolución / renovación con transacciones atómicas. */
export default function LoanModal({ open, mode = 'prestar', libro = null, prestamo = null, onClose }) {
  const [busy, setBusy] = useState(false);
  const config = MODE_CONFIG[mode] ?? MODE_CONFIG.prestar;
  const Icon = config.icon;
  const subtitle = mode === 'prestar'
    ? 'Se descuenta stock y se suma al lector en una sola transacción'
    : mode === 'devolver'
      ? 'Se repone el stock y se libera al lector en una sola transacción'
      : `Amplía la fecha límite ${DIAS_RENOVACION} días`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      title={config.title}
      subtitle={subtitle}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
          <button type="submit" form="loan-form" className={config.button} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
            {config.cta}
          </button>
        </>
      }
    >
      <LoanModalBody
        key={`${mode}-${libro?.id ?? ''}-${prestamo?.id ?? ''}`}
        mode={mode}
        libro={libro}
        prestamo={prestamo}
        onClose={onClose}
        busy={busy}
        setBusy={setBusy}
      />
    </Modal>
  );
}
