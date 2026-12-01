import { motion } from 'framer-motion';
import { BookmarkX, Clock, Loader2, PackageCheck, Search, Ticket, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ReservaModal from '../components/ReservaModal';
import { useAuth, useLibraryData, useToast } from '../hooks/useAppContext';
import { DIAS_PRESTAMO_DEFAULT, cancelarReserva, entregarReserva, getErrorMessage } from '../services/firestoreService';
import { formatDateTime, normalizeText } from '../utils/format';
import { normalizarCodigo } from '../utils/reservaRules';

const ESTADOS = {
  pendiente: { label: 'Pendiente', className: 'bg-amber-soft text-amber', icon: Clock },
  vencida: { label: 'Vencida', className: 'bg-danger-soft text-danger', icon: XCircle },
  entregada: { label: 'Entregada', className: 'bg-moss-soft text-moss', icon: PackageCheck },
  cancelada: { label: 'Cancelada', className: 'bg-paper-2 text-ink-soft', icon: BookmarkX },
};

const TABS = [
  { id: 'abiertas', label: 'Por entregar' },
  { id: 'vencida', label: 'Vencidas' },
  { id: 'todas', label: 'Todas' },
];

function EstadoBadge({ estado }) {
  const meta = ESTADOS[estado] ?? ESTADOS.cancelada;
  const Icon = meta.icon;
  return (
    <span className={`badge ${meta.className}`}>
      <Icon className="h-3 w-3" /> {meta.label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Mostrador (personal): buscar por código y entregar                  */
/* ------------------------------------------------------------------ */

function Mostrador({ reservas, librosById, lectoresById }) {
  const toast = useToast();
  const [texto, setTexto] = useState('');
  const [codigoBuscado, setCodigoBuscado] = useState(null);
  const [dias, setDias] = useState(DIAS_PRESTAMO_DEFAULT);
  const [busy, setBusy] = useState(null);

  const encontrada = codigoBuscado ? reservas.find((r) => r.id === codigoBuscado) : null;
  const libro = encontrada ? librosById.get(encontrada.libroId) : null;
  const lector = encontrada ? lectoresById.get(encontrada.lectorId) : null;
  const abierta = encontrada && (encontrada.estado === 'pendiente' || encontrada.estado === 'vencida');

  const buscar = (event) => {
    event.preventDefault();
    if (!texto.trim()) return;
    setCodigoBuscado(normalizarCodigo(texto));
  };

  const entregar = async () => {
    setBusy('entregar');
    try {
      await entregarReserva(encontrada.id, dias);
      toast.success('Libro entregado', `La reserva ${encontrada.id} se registró como préstamo por ${dias} días.`);
      setTexto('');
      setCodigoBuscado(null);
    } catch (error) {
      toast.error('No se pudo entregar', getErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const cancelar = async () => {
    setBusy('cancelar');
    try {
      await cancelarReserva(encontrada.id);
      toast.success('Reserva cancelada', 'El ejemplar volvió al stock.');
    } catch (error) {
      toast.error('No se pudo cancelar', getErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="card mb-6 p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent-dark"><Ticket className="h-4 w-4" /></span>
        <div>
          <h2 className="font-serif text-lg font-semibold text-ink">Mostrador</h2>
          <p className="text-xs text-ink-muted">Ingresa el código que muestra el lector para entregarle el libro.</p>
        </div>
      </div>

      <form onSubmit={buscar} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          className="input font-mono uppercase tracking-widest sm:max-w-xs"
          value={texto}
          onChange={(event) => setTexto(event.target.value)}
          placeholder="BP-XXXXXX"
          maxLength={12}
          aria-label="Código de reserva"
          autoComplete="off"
        />
        <button type="submit" className="btn-primary"><Search className="h-4 w-4" /> Buscar</button>
      </form>

      {codigoBuscado && !encontrada && (
        <p className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">No existe ninguna reserva con el código {codigoBuscado}.</p>
      )}

      {encontrada && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl border border-line bg-paper/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xl font-bold tracking-widest text-ink">{encontrada.id}</p>
            <EstadoBadge estado={encontrada.estado} />
          </div>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-ink-muted">Libro</dt><dd className="text-ink">{libro?.titulo ?? 'Libro eliminado'}</dd></div>
            <div><dt className="text-xs text-ink-muted">Lector</dt><dd className="text-ink">{lector?.nombreCompleto ?? 'Lector no encontrado'}</dd></div>
            <div><dt className="text-xs text-ink-muted">Válida hasta</dt><dd className="text-ink">{formatDateTime(encontrada.expiraEn)}</dd></div>
          </dl>
          {encontrada.estado === 'vencida' && (
            <p className="mt-3 text-xs text-danger">El plazo venció, pero el ejemplar sigue apartado: puedes entregarlo igual o cancelar para liberarlo.</p>
          )}
          {abierta ? (
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="block">
                <span className="label">Días de préstamo</span>
                <input className="input sm:w-32" type="number" min={1} max={60} value={dias} onChange={(event) => setDias(event.target.value)} />
              </label>
              <button type="button" className="btn-accent" onClick={entregar} disabled={Boolean(busy)}>
                {busy === 'entregar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />} Entregar libro
              </button>
              <button type="button" className="btn-ghost text-danger" onClick={cancelar} disabled={Boolean(busy)}>
                {busy === 'cancelar' && <Loader2 className="h-4 w-4 animate-spin" />} Cancelar reserva
              </button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">Esta reserva ya fue {encontrada.estado === 'entregada' ? 'entregada' : 'cancelada'}.</p>
          )}
        </motion.div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                             */
/* ------------------------------------------------------------------ */

export default function Reservas() {
  const { search } = useOutletContext();
  const { reservas, librosById, lectoresById } = useLibraryData();
  const { isStaff } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState(isStaff ? 'abiertas' : 'todas');
  const [verCodigo, setVerCodigo] = useState(null);
  const [aLiberar, setALiberar] = useState(null);
  const [liberando, setLiberando] = useState(false);

  const filtradas = useMemo(() => {
    const term = normalizeText(search);
    return reservas.filter((r) => {
      if (tab === 'abiertas' && r.estado !== 'pendiente' && r.estado !== 'vencida') return false;
      if (tab === 'vencida' && r.estado !== 'vencida') return false;
      if (!term) return true;
      const libro = librosById.get(r.libroId)?.titulo ?? '';
      const lector = lectoresById.get(r.lectorId)?.nombreCompleto ?? '';
      return normalizeText(`${r.id} ${libro} ${lector}`).includes(term);
    });
  }, [reservas, tab, search, librosById, lectoresById]);

  const reservaVer = verCodigo ? reservas.find((r) => r.id === verCodigo) : null;

  const liberar = async () => {
    setLiberando(true);
    try {
      await cancelarReserva(aLiberar.id);
      toast.success('Reserva cancelada', 'El ejemplar volvió al stock.');
      setALiberar(null);
    } catch (error) {
      toast.error('No se pudo cancelar', getErrorMessage(error));
    } finally {
      setLiberando(false);
    }
  };

  return (
    <>
      {isStaff && <Mostrador reservas={reservas} librosById={librosById} lectoresById={lectoresById} />}

      {isStaff && (
        <div className="mb-4 flex gap-1.5 overflow-x-auto" role="tablist" aria-label="Filtrar reservas">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${tab === id ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'}`}
            >
              {label}
              {id !== 'todas' && (
                <span className="ml-1.5 tabular-nums opacity-70">
                  {reservas.filter((r) => (id === 'abiertas' ? r.estado === 'pendiente' || r.estado === 'vencida' : r.estado === id)).length}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {filtradas.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={isStaff ? 'Sin reservas en esta vista' : 'Aún no tienes reservas'}
          description={isStaff ? 'Las reservas que hagan los lectores aparecerán aquí.' : 'En el catálogo, pulsa "Reservar" en un libro disponible y recibirás un código para recogerlo.'}
        />
      ) : (
        <ul className="card divide-y divide-line/60 overflow-hidden">
          {filtradas.map((reserva) => {
            const libro = librosById.get(reserva.libroId);
            const lector = lectoresById.get(reserva.lectorId);
            const abierta = reserva.estado === 'pendiente' || reserva.estado === 'vencida';
            return (
              <li key={reserva.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold tracking-wider text-ink">{reserva.id}</span>
                    <EstadoBadge estado={reserva.estado} />
                  </div>
                  <p className="mt-1 truncate text-sm text-ink">{libro?.titulo ?? 'Libro eliminado'}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {isStaff && `${lector?.nombreCompleto ?? 'Lector'} · `}
                    Reservada {formatDateTime(reserva.creadaEn)}
                    {abierta && ` · válida hasta ${formatDateTime(reserva.expiraEn)}`}
                  </p>
                </div>
                {abierta && (
                  <div className="flex shrink-0 gap-2">
                    {!isStaff && (
                      <button type="button" className="btn-ghost !py-1.5 !text-xs" onClick={() => setVerCodigo(reserva.id)}>
                        <Ticket className="h-3.5 w-3.5" /> Ver código
                      </button>
                    )}
                    <button type="button" className="btn-ghost !py-1.5 !text-xs text-danger" onClick={() => setALiberar(reserva)}>
                      Cancelar
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ReservaModal
        open={Boolean(reservaVer)}
        libro={reservaVer ? librosById.get(reservaVer.libroId) : null}
        reserva={reservaVer}
        onClose={() => setVerCodigo(null)}
      />
      <ConfirmDialog
        open={Boolean(aLiberar)}
        title="¿Cancelar la reserva?"
        message={aLiberar ? `La reserva ${aLiberar.id} se cancelará y el ejemplar volverá a estar disponible.` : ''}
        confirmLabel="Cancelar reserva"
        busy={liberando}
        onConfirm={liberar}
        onClose={() => setALiberar(null)}
      />
    </>
  );
}
