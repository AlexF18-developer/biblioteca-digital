/*
 * Reglas de negocio de préstamos como funciones puras (sin Firebase), para poder probarlas
 * con `npm test`. firestoreService.js las aplica dentro de sus transacciones.
 */
import { toDate } from './format.js';

export const MAX_RENOVACIONES = 2;
export const MAX_PRESTAMOS_POR_LECTOR = 3;

/** Un préstamo 'activo' con la fecha límite vencida se considera 'atrasado'. */
export function estadoEfectivo(prestamo, now = Date.now()) {
  if (prestamo.estado === 'activo' && (toDate(prestamo.fechaLimite)?.getTime() ?? Infinity) < now) return 'atrasado';
  return prestamo.estado;
}

/**
 * Motivo por el que NO se puede prestar (o null si se puede), según el historial del lector.
 * `historial`: préstamos del lector; `prestamosActivos`: contador de su ficha.
 */
export function motivoNoPrestar({ historial, libroId, prestamosActivos = 0, now = Date.now() }) {
  const abiertos = historial.filter((p) => p.estado !== 'devuelto');
  if (abiertos.some((p) => estadoEfectivo(p, now) === 'atrasado')) {
    return 'El lector tiene préstamos vencidos: debe devolverlos antes de llevarse otro libro.';
  }
  if (abiertos.some((p) => p.libroId === libroId)) {
    return 'El lector ya tiene un ejemplar de este libro en préstamo.';
  }
  if (prestamosActivos >= MAX_PRESTAMOS_POR_LECTOR) {
    return `El lector ya tiene ${MAX_PRESTAMOS_POR_LECTOR} préstamos activos (máximo permitido).`;
  }
  return null;
}

/** Motivo por el que NO se puede renovar (o null si se puede). */
export function motivoNoRenovar(prestamo, now = Date.now()) {
  if (prestamo.estado !== 'activo') return 'Solo se pueden renovar préstamos activos (no devueltos ni atrasados).';
  const fechaLimite = toDate(prestamo.fechaLimite);
  if (fechaLimite && fechaLimite.getTime() < now) return 'El préstamo está vencido; debe devolverse antes de poder renovarse.';
  if ((prestamo.renovaciones ?? 0) >= MAX_RENOVACIONES) {
    return `Este préstamo ya alcanzó el máximo de ${MAX_RENOVACIONES} renovaciones.`;
  }
  return null;
}
