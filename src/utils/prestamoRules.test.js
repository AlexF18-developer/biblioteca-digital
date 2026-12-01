import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_PRESTAMOS_POR_LECTOR,
  MAX_RENOVACIONES,
  estadoEfectivo,
  motivoNoPrestar,
  motivoNoRenovar,
} from './prestamoRules.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 1, 12);
const enDias = (dias) => new Date(NOW + dias * DAY);

test('un préstamo activo con la fecha vencida se muestra como atrasado', () => {
  assert.equal(estadoEfectivo({ estado: 'activo', fechaLimite: enDias(-1) }, NOW), 'atrasado');
  assert.equal(estadoEfectivo({ estado: 'activo', fechaLimite: enDias(3) }, NOW), 'activo');
  assert.equal(estadoEfectivo({ estado: 'devuelto', fechaLimite: enDias(-10) }, NOW), 'devuelto');
});

test('permite prestar a un lector sin atrasos ni el mismo libro', () => {
  const historial = [{ estado: 'devuelto', libroId: 'lib-a', fechaLimite: enDias(-30) }];
  assert.equal(motivoNoPrestar({ historial, libroId: 'lib-a', prestamosActivos: 0, now: NOW }), null);
});

test('bloquea el préstamo si el lector tiene un préstamo vencido', () => {
  const historial = [{ estado: 'activo', libroId: 'lib-b', fechaLimite: enDias(-2) }];
  assert.match(motivoNoPrestar({ historial, libroId: 'lib-a', prestamosActivos: 1, now: NOW }), /vencidos/);
});

test('bloquea prestar dos veces el mismo libro al mismo lector', () => {
  const historial = [{ estado: 'activo', libroId: 'lib-a', fechaLimite: enDias(5) }];
  assert.match(motivoNoPrestar({ historial, libroId: 'lib-a', prestamosActivos: 1, now: NOW }), /ya tiene un ejemplar/);
});

test(`bloquea a partir de ${MAX_PRESTAMOS_POR_LECTOR} préstamos activos`, () => {
  assert.equal(motivoNoPrestar({ historial: [], libroId: 'x', prestamosActivos: MAX_PRESTAMOS_POR_LECTOR - 1, now: NOW }), null);
  assert.match(motivoNoPrestar({ historial: [], libroId: 'x', prestamosActivos: MAX_PRESTAMOS_POR_LECTOR, now: NOW }), /máximo/);
});

test(`permite renovar hasta ${MAX_RENOVACIONES} veces y luego bloquea`, () => {
  const base = { estado: 'activo', fechaLimite: enDias(4) };
  assert.equal(motivoNoRenovar({ ...base, renovaciones: MAX_RENOVACIONES - 1 }, NOW), null);
  assert.match(motivoNoRenovar({ ...base, renovaciones: MAX_RENOVACIONES }, NOW), /máximo/);
});

test('no renueva préstamos vencidos ni devueltos', () => {
  assert.match(motivoNoRenovar({ estado: 'activo', fechaLimite: enDias(-1), renovaciones: 0 }, NOW), /vencido/);
  assert.match(motivoNoRenovar({ estado: 'devuelto', fechaLimite: enDias(5), renovaciones: 0 }, NOW), /activos/);
});
