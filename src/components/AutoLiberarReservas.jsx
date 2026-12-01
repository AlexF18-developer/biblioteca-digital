import { useEffect, useRef } from 'react';
import { useAuth, useLibraryData, useToast } from '../hooks/useAppContext';
import { liberarReservaVencida } from '../services/firestoreService';

/**
 * Liberación automática de reservas vencidas (no recogidas).
 * Sin servidor propio (plan Spark), la ejecuta cualquier sesión abierta del personal: en cuanto una
 * reserva pasa sus 48 h, el ejemplar vuelve al stock y se aplica la penalización al lector.
 * Si dos sesiones lo intentan a la vez, la transacción deja pasar solo a una.
 */
export default function AutoLiberarReservas() {
  const { isStaff } = useAuth();
  const { reservas } = useLibraryData();
  const toast = useToast();
  const enCurso = useRef(new Set());

  useEffect(() => {
    if (!isStaff) return;
    const vencidas = reservas.filter((r) => r.estado === 'vencida' && !enCurso.current.has(r.id));
    if (vencidas.length === 0) return;
    vencidas.forEach((r) => enCurso.current.add(r.id));

    (async () => {
      let liberadas = 0;
      let bloqueos = 0;
      for (const reserva of vencidas) {
        try {
          if (await liberarReservaVencida(reserva.id)) bloqueos += 1;
          liberadas += 1;
        } catch (error) {
          // Otra sesión pudo liberarla primero: no es un error para el usuario.
          console.info(`[reservas] ${reserva.id}:`, error?.message);
        }
      }
      if (liberadas > 0) {
        toast.info(
          `${liberadas} reserva(s) no recogida(s) liberada(s)`,
          bloqueos > 0 ? `${bloqueos} lector(es) quedaron 7 días sin poder reservar.` : 'Los ejemplares volvieron al stock.',
        );
      }
    })();
  }, [isStaff, reservas, toast]);

  return null;
}
