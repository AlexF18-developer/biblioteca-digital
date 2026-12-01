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
  // una vencida aún no liberada sigue ocupando el cupo; una ya liberada (no_recogida) no
  const vencida = { estado: 'pendiente', libroId: 'a', expiraEn: new Date(NOW - HOUR) };
  assert.match(motivoNoReservar({ libroId: 'a', stockDisponible: 1, reservas: [vencida], now: NOW }), /pendiente de este libro/);
  assert.equal(motivoNoReservar({ libroId: 'a', stockDisponible: 1, reservas: [{ ...vencida, estado: 'no_recogida' }], now: NOW }), null);
});

/* ---------------- antiabuso ---------------- */
import {
  MAX_CANCELACIONES_24H,
  motivoBloqueoReservas,
  penalizacionNoRecogida,
  siguienteContadorCancelacion,
} from './reservaRules.js';

const DAY = 24 * HOUR;

test('bloquea reservar mientras dura el bloqueo por no recoger', () => {
  assert.match(motivoBloqueoReservas({ bloqueoReservasHasta: new Date(NOW + DAY) }, NOW), /no recogiste/);
  assert.equal(motivoBloqueoReservas({ bloqueoReservasHasta: new Date(NOW - HOUR) }, NOW), null);
  assert.match(motivoNoReservar({ libroId: 'a', stockDisponible: 1, lector: { bloqueoReservasHasta: new Date(NOW + DAY) }, now: NOW }), /no recogiste/);
});

test('bloquea reservar tras 3 cancelaciones en 24 h, y se libera al pasar la ventana', () => {
  const lector = { cancelacionesVentana: new Date(NOW - 2 * HOUR), cancelacionesConteo: MAX_CANCELACIONES_24H };
  assert.match(motivoBloqueoReservas(lector, NOW), /Cancelaste/);
  assert.equal(motivoBloqueoReservas({ ...lector, cancelacionesConteo: 2 }, NOW), null);
  assert.equal(motivoBloqueoReservas({ ...lector, cancelacionesVentana: new Date(NOW - 25 * HOUR) }, NOW), null);
});

test('la primera reserva no recogida no bloquea; la segunda en 30 días bloquea 7 días', () => {
  const primera = penalizacionNoRecogida({}, new Date(NOW - HOUR), NOW);
  assert.equal(primera.bloqueoReservasHasta, null);
  const segunda = penalizacionNoRecogida({ ultimaNoRecogida: new Date(NOW - 10 * DAY) }, new Date(NOW - HOUR), NOW);
  assert.equal(segunda.bloqueoReservasHasta.getTime(), NOW + 7 * DAY);
  const lejana = penalizacionNoRecogida({ ultimaNoRecogida: new Date(NOW - 40 * DAY) }, new Date(NOW - HOUR), NOW);
  assert.equal(lejana.bloqueoReservasHasta, null);
});

test('el contador de cancelaciones suma dentro de 24 h y reinicia después', () => {
  assert.deepEqual(siguienteContadorCancelacion({}, NOW), { reinicia: true, conteo: 1 });
  assert.deepEqual(siguienteContadorCancelacion({ cancelacionesVentana: new Date(NOW - HOUR), cancelacionesConteo: 2 }, NOW), { reinicia: false, conteo: 3 });
  assert.deepEqual(siguienteContadorCancelacion({ cancelacionesVentana: new Date(NOW - 30 * HOUR), cancelacionesConteo: 3 }, NOW), { reinicia: true, conteo: 1 });
});
