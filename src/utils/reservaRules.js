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
export function motivoNoReservar({ libroId, reservas = [], prestamos = [], stockDisponible = 0, estadoCuenta = 'activo', now = Date.now() }) {
  if (estadoCuenta !== 'activo') return 'Tu cuenta está sancionada: acércate a la biblioteca para regularizarla.';
  if (stockDisponible <= 0) return 'No quedan ejemplares disponibles para reservar.';
  const pendientes = reservas.filter((r) => estadoReserva(r, now) === 'pendiente');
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
