/*
 * Cálculos del dashboard como funciones puras (sin Firebase ni React), para probarlos con `npm test`.
 * Reciben los arreglos ya cargados por LibraryDataProvider (préstamos con `estado` efectivo).
 */
import { toDate } from './format.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** Indicadores principales. */
export function resumen({ libros, lectores, prestamos }) {
  const ejemplares = libros.reduce((acc, l) => acc + (l.stockTotal ?? 0), 0);
  const disponibles = libros.reduce((acc, l) => acc + (l.stockDisponible ?? 0), 0);
  const abiertos = prestamos.filter((p) => p.estado !== 'devuelto');
  const atrasados = abiertos.filter((p) => p.estado === 'atrasado').length;
  return {
    titulos: libros.length,
    ejemplares,
    prestados: ejemplares - disponibles,
    ocupacion: ejemplares > 0 ? Math.round(((ejemplares - disponibles) / ejemplares) * 100) : 0,
    activos: abiertos.length - atrasados,
    atrasados,
    agotados: libros.filter((l) => (l.stockDisponible ?? 0) === 0).length,
    lectores: lectores.length,
    sancionados: lectores.filter((l) => l.estadoCuenta === 'sancionado').length,
    devueltos: prestamos.filter((p) => p.estado === 'devuelto').length,
  };
}

/** Top N por cantidad de préstamos (histórico). `key`: 'libroId' o 'lectorId'. */
export function topPorPrestamos(prestamos, key, n = 5) {
  const conteo = new Map();
  for (const p of prestamos) {
    if (!p[key]) continue;
    conteo.set(p[key], (conteo.get(p[key]) ?? 0) + 1);
  }
  return [...conteo.entries()]
    .map(([id, total]) => ({ id, total }))
    .sort((a, b) => b.total - a.total || a.id.localeCompare(b.id))
    .slice(0, n);
}

/** Préstamos registrados por mes en los últimos `meses` meses (incluye meses con 0). */
export function prestamosPorMes(prestamos, meses = 6, now = Date.now()) {
  const hoy = new Date(now);
  const buckets = [];
  for (let i = meses - 1; i >= 0; i -= 1) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: `${MESES[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, total: 0 });
  }
  const index = new Map(buckets.map((b) => [b.key, b]));
  for (const p of prestamos) {
    const fecha = toDate(p.fechaPrestamo);
    if (!fecha) continue;
    const bucket = index.get(`${fecha.getFullYear()}-${fecha.getMonth()}`);
    if (bucket) bucket.total += 1;
  }
  return buckets;
}

/**
 * Préstamos que requieren atención: atrasados y los que vencen en los próximos `dias` días.
 * Ordenados del más urgente al menos urgente. `diasRestantes` negativo = días de atraso.
 */
export function requierenAtencion(prestamos, dias = 3, now = Date.now()) {
  return prestamos
    .filter((p) => p.estado !== 'devuelto')
    .map((p) => {
      const limite = toDate(p.fechaLimite);
      const diasRestantes = limite ? Math.ceil((limite.getTime() - now) / DAY_MS) : null;
      return { ...p, diasRestantes };
    })
    .filter((p) => p.estado === 'atrasado' || (p.diasRestantes !== null && p.diasRestantes <= dias))
    .sort((a, b) => (a.diasRestantes ?? 0) - (b.diasRestantes ?? 0));
}
