import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluatePassword, isCommonPassword, validatePassword } from './passwordPolicy.js';

test('rechaza contraseñas cortas', () => {
  assert.equal(validatePassword('Abc12345').valid, false);
});

test('rechaza contraseñas comunes y sus variantes', () => {
  assert.equal(isCommonPassword('123456'), true);
  assert.equal(isCommonPassword('Password2024!'), true);
  assert.equal(validatePassword('Biblioteca123').valid, false);
});

test('rechaza contraseñas con el correo o el nombre', () => {
  const ctx = { email: 'ana.torres@correo.com', nombreCompleto: 'Ana Torres' };
  assert.equal(validatePassword('Torres-Lectura-2026', ctx).valid, false);
});

test('exige mayúscula, minúscula y número', () => {
  assert.equal(validatePassword('soloMinusculasyletras').valid, false);
  assert.equal(validatePassword('SOLOMAYUSCULAS12345').valid, false);
});

test('acepta una contraseña robusta', () => {
  const result = validatePassword('Libros&Cafe-Lima2026', { email: 'ana@correo.com', nombreCompleto: 'Ana Pérez' });
  assert.deepEqual(result, { valid: true, errors: [] });
  assert.equal(evaluatePassword('Libros&Cafe-Lima2026').score, 1);
});
