import { BookmarkPlus, Check, Copy, Loader2, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '../hooks/useAppContext';
import { cancelarReserva, crearReserva, getErrorMessage } from '../services/firestoreService';
import { formatDateTime } from '../utils/format';
import { HORAS_RESERVA } from '../utils/reservaRules';
import Modal from './Modal';

/** Código grande, fácil de mostrar en el mostrador o de dictar. */
export function CodigoReserva({ codigo }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      /* el portapapeles puede no estar disponible; el código sigue visible */
    }
  };
  return (
    <div className="rounded-2xl border-2 border-dashed border-accent/40 bg-accent-soft/40 px-4 py-5 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-accent-dark">Tu código de reserva</p>
      <p className="mt-2 font-mono text-3xl font-bold tracking-[0.18em] text-ink sm:text-4xl">{codigo}</p>
      <button type="button" onClick={copiar} className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-accent-dark hover:underline">
        {copiado ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copiado ? 'Copiado' : 'Copiar código'}
      </button>
    </div>
  );
}

/**
 * Flujo de reserva del lector:
 * - sin reserva: confirma y crea (aparta 1 ejemplar por HORAS_RESERVA horas);
 * - con reserva pendiente: muestra el código y permite cancelarla.
 */
export default function ReservaModal({ open, libro, reserva, onClose }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [codigoNuevo, setCodigoNuevo] = useState(null);

  useEffect(() => {
    if (open) setCodigoNuevo(null);
  }, [open, libro?.id]);

  if (!libro) return <Modal open={false} onClose={onClose} />;

  const codigo = reserva?.codigo ?? codigoNuevo;
  const expira = reserva?.expiraEn;

  const reservar = async () => {
    setBusy(true);
    try {
      const nuevo = await crearReserva(libro.id);
      setCodigoNuevo(nuevo);
      toast.success('¡Reserva confirmada!', `Código ${nuevo}. Preséntalo en el mostrador.`);
    } catch (error) {
      toast.error('No se pudo reservar', getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const cancelar = async () => {
    setBusy(true);
    try {
      await cancelarReserva(codigo);
      toast.success('Reserva cancelada', 'El ejemplar volvió a estar disponible.');
      onClose();
    } catch (error) {
      toast.error('No se pudo cancelar', getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const vencida = reserva?.estado === 'vencida';
  const footer = codigo ? (
    <>
      {!vencida && (
        <button type="button" className="btn-ghost text-danger" onClick={cancelar} disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Cancelar reserva
        </button>
      )}
      <button type="button" className="btn-primary" onClick={onClose} disabled={busy}>Listo</button>
    </>
  ) : (
    <>
      <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Volver</button>
      <button type="button" className="btn-accent" onClick={reservar} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookmarkPlus className="h-4 w-4" />} Confirmar reserva
      </button>
    </>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      size="sm"
      title={codigo ? 'Reserva confirmada' : 'Reservar libro'}
      subtitle={libro.titulo}
      footer={footer}
    >
      {codigo ? (
        <div className="space-y-4">
          {vencida && (
            <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
              Esta reserva venció sin recogerse y se liberará como "no recogida". Si no recoges 2 reservas en 30 días, no podrás reservar por 7 días.
            </p>
          )}
          <CodigoReserva codigo={codigo} />
          <ul className="space-y-2 text-sm text-ink-soft">
            <li className="flex gap-2"><Ticket className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> Muestra este código en el mostrador y te entregarán el libro.</li>
            <li className="flex gap-2"><Ticket className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> {expira ? `Válido hasta el ${formatDateTime(expira)}.` : `Válido por ${HORAS_RESERVA} horas.`} Después, el ejemplar puede liberarse.</li>
            <li className="flex gap-2"><Ticket className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> También lo encuentras en "Mis reservas".</li>
          </ul>
        </div>
      ) : (
        <div className="space-y-3 text-sm text-ink-soft">
          <p>
            Se apartará <strong className="text-ink">1 ejemplar</strong> de <strong className="text-ink">{libro.titulo}</strong> a tu nombre durante{' '}
            <strong className="text-ink">{HORAS_RESERVA} horas</strong>.
          </p>
          <p>Recibirás un código único: preséntalo en la biblioteca para recoger el libro. Puedes cancelar la reserva cuando quieras.</p>
        </div>
      )}
    </Modal>
  );
}
