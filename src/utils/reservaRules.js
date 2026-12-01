/*
 * Reglas de negocio de las reservas como funciones puras (sin Firebase), probadas con `npm test`.
 * Una reserva aparta 1 ejemplar durante HORAS_RESERVA; en el mostrador se entrega con su código.
 */
import { toDate } from './format.js';
import { estadoEfectivo } from './prestamoRules.js';

export const HORAS_RESERVA = 48;
export const MAX_RESERVAS_PENDIENTES = 2;

/** Sin 0/O ni 1/I/L para que el código se pueda dictar y leer sin confusiones. */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODIGO_REGEX = /^BP-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;

/** Código legible tipo "BP-7K3Q9X". `random` se inyecta para poder probarlo. */
export function generarCodigo(random = Math.random) {
  let codigo = 'BP-';
  for (let i = 0; i < 6; i += 1) codigo += ALFABETO[Math.floor(random() * ALFABETO.length)];
  return codigo;
}

/** Normaliza lo que escribe el bibliotecario: "bp 7k3q9x" → "BP-7K3Q9X". */
export function normalizarCodigo(texto = '') {
  const limpio = String(texto).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cuerpo = limpio.startsWith('BP') ? limpio.slice(2) : limpio;
  return `BP-${cuerpo}`;
}

/** Una reserva 'pendiente' cuyo plazo ya pasó se muestra como 'vencida'. */
export function estadoReserva(reserva, now = Date.now()) {
  if (reserva.estado === 'pendiente' && (toDate(reserva.expiraEn)?.getTime() ?? Infinity) < now) return 'vencida';
  return reserva.estado;
}

/** Motivo por el que el lector NO puede reservar (o null si puede). */
export function motivoNoReservar({ libroId, reservas = [], prestamos = [], stockDisponible = 0, estadoCuenta = 'activo', lector = {}, now = Date.now() }) {
  if (estadoCuenta !== 'activo') return 'Tu cuenta está sancionada: acércate a la biblioteca para regularizarla.';
  const bloqueo = motivoBloqueoReservas(lector, now);
  if (bloqueo) return bloqueo;
  if (stockDisponible <= 0) return 'No quedan ejemplares disponibles para reservar.';
  // Una reserva vencida sigue ocupando su cupo hasta que se libere como "no recogida".
  const pendientes = reservas.filter((r) => ['pendiente', 'vencida'].includes(estadoReserva(r, now)));
  if (pendientes.some((r) => r.libroId === libroId)) return 'Ya tienes una reserva pendiente de este libro.';
  if (pendientes.length >= MAX_RESERVAS_PENDIENTES) {
    return `Solo puedes tener ${MAX_RESERVAS_PENDIENTES} reservas pendientes a la vez.`;
  }
  const abiertos = prestamos.filter((p) => p.estado !== 'devuelto');
  if (abiertos.some((p) => estadoEfectivo(p, now) === 'atrasado')) {
    return 'Tienes préstamos vencidos: devuélvelos antes de reservar otro libro.';
  }
  if (abiertos.some((p) => p.libroId === libroId)) return 'Ya tienes este libro en préstamo.';
  return null;
}

/* ------------------------------------------------------------------ */
/* Antiabuso                                                           */
/* ------------------------------------------------------------------ */

const DAY_MS = 24 * 60 * 60 * 1000;
export const DIAS_VENTANA_NO_RECOGIDAS = 30;
export const DIAS_BLOQUEO = 7;
export const MAX_CANCELACIONES_24H = 3;

const ms = (value) => toDate(value)?.getTime() ?? null;

/**
 * Bloqueos de la ficha del lector que impiden reservar (o null si puede).
 * - bloqueoReservasHasta: por no recoger reservas.
 * - cancelacionesVentana / cancelacionesConteo: cancelaciones en las últimas 24 h.
 */
export function motivoBloqueoReservas(lector = {}, now = Date.now()) {
  const hasta = ms(lector.bloqueoReservasHasta);
  if (hasta && hasta > now) {
    return `No puedes reservar hasta el ${new Date(hasta).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })}: no recogiste 2 reservas en ${DIAS_VENTANA_NO_RECOGIDAS} días.`;
  }
  const ventana = ms(lector.cancelacionesVentana);
  if (ventana && ventana > now - DAY_MS && (lector.cancelacionesConteo ?? 0) >= MAX_CANCELACIONES_24H) {
    return `Cancelaste ${MAX_CANCELACIONES_24H} reservas en las últimas 24 horas: podrás reservar de nuevo más tarde.`;
  }
  return null;
}

/**
 * Penalización al liberar una reserva no recogida. `fechaNoRecogida` = cuando venció.
 * Si ya había otra no recogida en los últimos 30 días, bloquea 7 días desde `now`.
 */
export function penalizacionNoRecogida(lector = {}, fechaNoRecogida, now = Date.now()) {
  const nueva = ms(fechaNoRecogida) ?? now;
  const anterior = ms(lector.ultimaNoRecogida);
  const reincide = anterior !== null && Math.abs(nueva - anterior) <= DIAS_VENTANA_NO_RECOGIDAS * DAY_MS;
  return {
    ultimaNoRecogida: new Date(nueva),
    bloqueoReservasHasta: reincide ? new Date(now + DIAS_BLOQUEO * DAY_MS) : null,
  };
}

/**
 * Contador de cancelaciones del lector: si la ventana de 24 h sigue vigente suma 1; si no, reinicia en 1.
 * `reinicia` indica que la ventana debe empezar ahora (la app usa serverTimestamp y las reglas lo verifican).
 */
export function siguienteContadorCancelacion(lector = {}, now = Date.now()) {
  const ventana = ms(lector.cancelacionesVentana);
  if (ventana && ventana > now - DAY_MS) return { reinicia: false, conteo: (lector.cancelacionesConteo ?? 0) + 1 };
  return { reinicia: true, conteo: 1 };
}
