import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prestamosPorMes, requierenAtencion, resumen, topPorPrestamos } from './dashboardStats.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 1, 12).getTime();
const enDias = (d) => new Date(NOW + d * DAY);

test('resumen calcula ejemplares prestados, ocupación y atrasados', () => {
  const r = resumen({
    libros: [
      { stockTotal: 4, stockDisponible: 1 },
      { stockTotal: 6, stockDisponible: 0 },
    ],
    lectores: [{ estadoCuenta: 'activo' }, { estadoCuenta: 'sancionado' }],
    prestamos: [{ estado: 'activo' }, { estado: 'atrasado' }, { estado: 'devuelto' }],
  });
  assert.equal(r.ejemplares, 10);
  assert.equal(r.prestados, 9);
  assert.equal(r.ocupacion, 90);
  assert.equal(r.activos, 1);
  assert.equal(r.atrasados, 1);
  assert.equal(r.agotados, 1);
  assert.equal(r.sancionados, 1);
});

test('topPorPrestamos ordena por cantidad y respeta el límite', () => {
  const prestamos = [{ libroId: 'a' }, { libroId: 'b' }, { libroId: 'b' }, { libroId: 'c' }, { libroId: 'b' }, { libroId: 'a' }];
  assert.deepEqual(topPorPrestamos(prestamos, 'libroId', 2), [{ id: 'b', total: 3 }, { id: 'a', total: 2 }]);
});

test('prestamosPorMes incluye meses vacíos y cuenta por mes', () => {
  const meses = prestamosPorMes([{ fechaPrestamo: new Date(2026, 11, 1) }, { fechaPrestamo: new Date(2026, 9, 5) }, { fechaPrestamo: new Date(2025, 0, 1) }], 3, NOW);
  assert.deepEqual(meses.map((m) => m.total), [1, 0, 1]);
  assert.equal(meses.at(-1).label, 'Dic 26');
});

test('requierenAtencion lista atrasados y por vencer, del más urgente al menos urgente', () => {
  const lista = requierenAtencion([
    { id: 'ok', estado: 'activo', fechaLimite: enDias(10) },
    { id: 'pronto', estado: 'activo', fechaLimite: enDias(2) },
    { id: 'tarde', estado: 'atrasado', fechaLimite: enDias(-4) },
    { id: 'fin', estado: 'devuelto', fechaLimite: enDias(-9) },
  ], 3, NOW);
  assert.deepEqual(lista.map((p) => p.id), ['tarde', 'pronto']);
  assert.equal(lista[0].diasRestantes, -4);
});
