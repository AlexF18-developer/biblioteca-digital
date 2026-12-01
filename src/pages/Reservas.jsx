import { motion } from 'framer-motion';
import { Ban, BookmarkX, Clock, IdCard, Loader2, PackageCheck, Search, ShieldAlert, Ticket, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import LectorModal from '../components/LectorModal';
import ReservaModal from '../components/ReservaModal';
import { useAuth, useLibraryData, useToast } from '../hooks/useAppContext';
import { DIAS_PRESTAMO_DEFAULT, cancelarReserva, entregarReserva, getErrorMessage, liberarReservaVencida } from '../services/firestoreService';
import { formatDateTime, normalizeText } from '../utils/format';
import { DIAS_BLOQUEO, MAX_CANCELACIONES_24H, MAX_RESERVAS_PENDIENTES, motivoBloqueoReservas, normalizarCodigo } from '../utils/reservaRules';

const ESTADOS = {
  pendiente: { label: 'Pendiente', className: 'bg-amber-soft text-amber', icon: Clock },
  vencida: { label: 'Vencida', className: 'bg-danger-soft text-danger', icon: XCircle },
  entregada: { label: 'Entregada', className: 'bg-moss-soft text-moss', icon: PackageCheck },
  cancelada: { label: 'Cancelada', className: 'bg-paper-2 text-ink-soft', icon: BookmarkX },
  no_recogida: { label: 'No recogida', className: 'bg-danger-soft text-danger', icon: Ban },
};

const TABS = [
  { id: 'abiertas', label: 'Por entregar' },
  { id: 'no_recogida', label: 'No recogidas' },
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
  const [editarLector, setEditarLector] = useState(false);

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
      if (encontrada.estado === 'vencida') {
        const bloqueado = await liberarReservaVencida(encontrada.id);
        toast.success('Reserva liberada como no recogida', bloqueado ? `El lector no podrá reservar por ${DIAS_BLOQUEO} días.` : 'El ejemplar volvió al stock.');
        return;
      }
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
          {abierta && lector && !lector.dni && (
            <div className="mt-3 flex flex-col gap-2 rounded-xl border border-amber/30 bg-amber-soft px-3 py-2.5 text-sm text-amber sm:flex-row sm:items-center sm:justify-between">
              <p><strong>Faltan sus datos.</strong> Se registró con su cuenta: pídele su DNI y complétalo antes de entregar.</p>
              <button type="button" className="btn-ghost shrink-0 !py-1.5 !text-xs" onClick={() => setEditarLector(true)}>
                <IdCard className="h-3.5 w-3.5" /> Completar datos
              </button>
            </div>
          )}
          {encontrada.estado === 'vencida' && (
            <p className="mt-3 text-xs text-danger">El plazo venció: se liberará sola como "no recogida" (con penalización al lector). Si el lector está aquí, aún puedes entregarla.</p>
          )}
          {abierta ? (
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="block">
                <span className="label">Días de préstamo</span>
                <input className="input sm:w-32" type="number" min={1} max={60} value={dias} onChange={(event) => setDias(event.target.value)} />
              </label>
              <button type="button" className="btn-accent" onClick={entregar} disabled={Boolean(busy) || !lector?.dni} title={lector?.dni ? undefined : 'Completa primero el DNI del lector'}>
                {busy === 'entregar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />} Entregar libro
              </button>
              <button type="button" className="btn-ghost text-danger" onClick={cancelar} disabled={Boolean(busy)}>
                {busy === 'cancelar' && <Loader2 className="h-4 w-4 animate-spin" />} {encontrada.estado === 'vencida' ? 'Liberar (no recogida)' : 'Cancelar reserva'}
              </button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">Esta reserva ya fue {ESTADOS[encontrada.estado]?.label.toLowerCase() ?? encontrada.estado}.</p>
          )}
        </motion.div>
      )}
      <LectorModal open={editarLector} lector={lector} onClose={() => setEditarLector(false)} />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                             */
/* ------------------------------------------------------------------ */

export default function Reservas() {
  const { search } = useOutletContext();
  const { reservas, librosById, lectoresById, lectores } = useLibraryData();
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
      if (tab === 'no_recogida' && r.estado !== 'no_recogida') return false;
      if (!term) return true;
      const libro = librosById.get(r.libroId)?.titulo ?? '';
      const lector = lectoresById.get(r.lectorId)?.nombreCompleto ?? '';
      return normalizeText(`${r.id} ${libro} ${lector}`).includes(term);
    });
  }, [reservas, tab, search, librosById, lectoresById]);

  const reservaVer = verCodigo ? reservas.find((r) => r.id === verCodigo) : null;
  // Lector: su propia ficha (las reglas solo le entregan la suya) para mostrar bloqueos vigentes.
  const bloqueo = !isStaff && lectores[0] ? motivoBloqueoReservas(lectores[0]) : null;

  const liberar = async () => {
    setLiberando(true);
    try {
      if (aLiberar.estado === 'vencida') {
        const bloqueado = await liberarReservaVencida(aLiberar.id);
        toast.success('Reserva liberada como no recogida', bloqueado ? `El lector no podrá reservar por ${DIAS_BLOQUEO} días.` : 'El ejemplar volvió al stock.');
        setALiberar(null);
        return;
      }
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

      {!isStaff && (
        <div className={`mb-5 flex gap-3 rounded-2xl border p-4 text-sm ${bloqueo ? 'border-danger/30 bg-danger-soft text-danger' : 'border-line bg-paper/60 text-ink-soft'}`}>
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          {bloqueo ? (
            <p><strong>Reservas bloqueadas.</strong> {bloqueo}</p>
          ) : (
            <p>
              Puedes tener hasta {MAX_RESERVAS_PENDIENTES} reservas a la vez. Si no recoges 2 en 30 días, no podrás reservar por {DIAS_BLOQUEO} días;
              y tras {MAX_CANCELACIONES_24H} cancelaciones en 24 horas tendrás que esperar para reservar de nuevo.
            </p>
          )}
        </div>
      )}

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
                    {!isStaff && reserva.estado === 'pendiente' && (
                      <button type="button" className="btn-ghost !py-1.5 !text-xs" onClick={() => setVerCodigo(reserva.id)}>
                        <Ticket className="h-3.5 w-3.5" /> Ver código
                      </button>
                    )}
                    {(isStaff || reserva.estado === 'pendiente') && (
                      <button type="button" className="btn-ghost !py-1.5 !text-xs text-danger" onClick={() => setALiberar(reserva)}>
                        {reserva.estado === 'vencida' ? 'Liberar' : 'Cancelar'}
                      </button>
                    )}
                    {!isStaff && reserva.estado === 'vencida' && (
                      <span className="text-xs text-danger">Venció sin recogerse</span>
                    )}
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
        message={aLiberar ? (aLiberar.estado === 'vencida'
          ? `La reserva ${aLiberar.id} se marcará como no recogida: el ejemplar vuelve al stock y se penaliza al lector.`
          : `La reserva ${aLiberar.id} se cancelará y el ejemplar volverá a estar disponible.${isStaff ? '' : ` Cuenta para tu límite de ${MAX_CANCELACIONES_24H} cancelaciones en 24 h.`}`) : ''}
        confirmLabel="Cancelar reserva"
        busy={liberando}
        onConfirm={liberar}
        onClose={() => setALiberar(null)}
      />
    </>
  );
}
