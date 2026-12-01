import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CODIGO_REGEX,
  MAX_RESERVAS_PENDIENTES,
  estadoReserva,
  generarCodigo,
  motivoNoReservar,
  normalizarCodigo,
} from './reservaRules.js';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 1, 12);

test('el código tiene formato BP-XXXXXX y evita caracteres ambiguos', () => {
  for (let i = 0; i < 200; i += 1) assert.match(generarCodigo(), CODIGO_REGEX);
  assert.doesNotMatch(generarCodigo(() => 0.999).slice(3), /[01IOL]/);
});

test('normaliza lo que escribe el bibliotecario', () => {
  assert.equal(normalizarCodigo(' bp 7k3q9x '), 'BP-7K3Q9X');
  assert.equal(normalizarCodigo('7K3Q9X'), 'BP-7K3Q9X');
  assert.equal(normalizarCodigo('BP-7K3Q9X'), 'BP-7K3Q9X');
});

test('una reserva pendiente vencida se muestra como vencida', () => {
  assert.equal(estadoReserva({ estado: 'pendiente', expiraEn: new Date(NOW - HOUR) }, NOW), 'vencida');
  assert.equal(estadoReserva({ estado: 'pendiente', expiraEn: new Date(NOW + HOUR) }, NOW), 'pendiente');
  assert.equal(estadoReserva({ estado: 'entregada', expiraEn: new Date(NOW - HOUR) }, NOW), 'entregada');
});

test('permite reservar con stock, cuenta activa y sin conflictos', () => {
  assert.equal(motivoNoReservar({ libroId: 'a', stockDisponible: 2, now: NOW }), null);
});

test('bloquea sin stock, con cuenta sancionada o con préstamos vencidos', () => {
  assert.match(motivoNoReservar({ libroId: 'a', stockDisponible: 0, now: NOW }), /ejemplares/);
  assert.match(motivoNoReservar({ libroId: 'a', stockDisponible: 1, estadoCuenta: 'sancionado', now: NOW }), /sancionada/);
  const prestamos = [{ estado: 'activo', libroId: 'b', fechaLimite: new Date(NOW - 24 * HOUR) }];
  assert.match(motivoNoReservar({ libroId: 'a', stockDisponible: 1, prestamos, now: NOW }), /vencidos/);
});

test('bloquea reservas duplicadas y respeta el máximo de pendientes', () => {
  const pendiente = (libroId) => ({ estado: 'pendiente', libroId, expiraEn: new Date(NOW + HOUR) });
  assert.match(motivoNoReservar({ libroId: 'a', stockDisponible: 1, reservas: [pendiente('a')], now: NOW }), /pendiente de este libro/);
  const llenas = Array.from({ length: MAX_RESERVAS_PENDIENTES }, (_, i) => pendiente(`x${i}`));
  assert.match(motivoNoReservar({ libroId: 'a', stockDisponible: 1, reservas: llenas, now: NOW }), /Solo puedes/);
  const vencida = { estado: 'pendiente', libroId: 'a', expiraEn: new Date(NOW - HOUR) };
  assert.equal(motivoNoReservar({ libroId: 'a', stockDisponible: 1, reservas: [vencida], now: NOW }), null);
});
