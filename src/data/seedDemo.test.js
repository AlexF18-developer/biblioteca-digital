import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CODIGO_REGEX } from '../utils/reservaRules.js';
import { LECTORES_DEMO, buildDemoExtra } from './seedDemo.js';

const NOW = new Date(2026, 11, 1, 17);
const libros = ['lib-1984', 'lib-hobbit', 'lib-sapiens', 'lib-thinking-fast', 'lib-harry-potter', 'lib-clean-architecture',
  'lib-alquimista', 'lib-cosmos', 'lib-orient-express', 'lib-ficciones', 'lib-steve-jobs', 'lib-matilda', 'lib-atomic-habits',
  'lib-principito', 'lib-cien-anios', 'lib-clean-code'].map((id) => ({ id, stockDisponible: 2 }));
const demo = buildDemoExtra({ now: NOW, libros, lectoresExistentes: [{ id: 'lec-001' }] });

test('es determinista', () => {
  const otra = buildDemoExtra({ now: NOW, libros, lectoresExistentes: [{ id: 'lec-001' }] });
  assert.deepEqual(otra.prestamos.map((p) => [p.id, p.libroId, p.lectorId]), demo.prestamos.map((p) => [p.id, p.libroId, p.lectorId]));
});

test('DNIs válidos y únicos', () => {
  const dnis = LECTORES_DEMO.map((l) => l.dni);
  assert.ok(dnis.every((d) => /^\d{8}$/.test(d)));
  assert.equal(new Set(dnis).size, dnis.length);
});

test('ningún libro queda con stock negativo y se respeta el máximo de 3 préstamos', () => {
  for (const libro of libros) assert.ok((demo.descuentos.get(libro.id) ?? 0) <= libro.stockDisponible);
  assert.ok(demo.lectores.every((l) => l.prestamosActivos <= 3));
  const sancionado = demo.lectores.find((l) => l.estadoCuenta === 'sancionado');
  assert.equal(sancionado.prestamosActivos, 0);
});

test('el contador de cada lector coincide con sus préstamos abiertos', () => {
  for (const lector of demo.lectores) {
    const abiertos = demo.prestamos.filter((p) => p.lectorId === lector.id && p.estado !== 'devuelto').length;
    assert.equal(lector.prestamosActivos, abiertos);
  }
});

test('el historial cubre 5 meses y ninguna devolución está en el futuro ni antes del préstamo', () => {
  const devueltos = demo.prestamos.filter((p) => p.estado === 'devuelto');
  const meses = new Set(devueltos.map((p) => `${p.fechaPrestamo.getFullYear()}-${p.fechaPrestamo.getMonth()}`));
  assert.equal(meses.size, 5);
  assert.ok(devueltos.every((p) => p.fechaDevolucion <= NOW && p.fechaDevolucion > p.fechaPrestamo));
});

test('hay préstamos atrasados y por vencer, y reservas en todos los estados con códigos válidos', () => {
  const abiertos = demo.prestamos.filter((p) => p.estado === 'activo');
  assert.ok(abiertos.some((p) => p.fechaLimite < NOW), 'al menos un atrasado');
  assert.ok(abiertos.some((p) => p.fechaLimite > NOW && p.fechaLimite - NOW < 3 * 86400000), 'al menos uno por vencer');
  assert.ok(demo.reservas.every((r) => CODIGO_REGEX.test(r.codigo)));
  for (const estado of ['pendiente', 'entregada', 'cancelada']) assert.ok(demo.reservas.some((r) => r.estado === estado), estado);
  assert.ok(demo.reservas.some((r) => r.estado === 'pendiente' && r.expiraEn < NOW), 'una pendiente vencida');
});
