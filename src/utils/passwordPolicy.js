export const PASSWORD_MIN_LENGTH = 12;

const COMMON_PASSWORDS = new Set([
  '123456', '12345678', '123456789', '1234567890', '123456789012', 'password', 'password1', 'contrasena',
  'contrasena123', 'qwerty', 'qwerty123', 'qwertyuiop', 'abc123', 'admin', 'admin123', 'iloveyou',
  'welcome', 'letmein', 'monkey', 'dragon', 'football', 'bibliotecario', 'biblioteca', 'biblioteca123',
  'books&pages', 'bookspages', 'peru123', 'lima1234',
]);

/** Reglas que debe cumplir una contraseña nueva. `test` recibe la contraseña y el contexto (correo, nombre). */
export const PASSWORD_RULES = [
  { id: 'length', label: `Al menos ${PASSWORD_MIN_LENGTH} caracteres`, test: (p) => p.length >= PASSWORD_MIN_LENGTH },
  { id: 'lower', label: 'Una letra minúscula', test: (p) => /[a-z]/.test(p) },
  { id: 'upper', label: 'Una letra mayúscula', test: (p) => /[A-Z]/.test(p) },
  { id: 'digit', label: 'Un número', test: (p) => /\d/.test(p) },
  { id: 'common', label: 'No es una contraseña común', test: (p) => !isCommonPassword(p) },
  { id: 'personal', label: 'No contiene tu correo ni tu nombre', test: (p, ctx) => !containsPersonalData(p, ctx) },
];

export function isCommonPassword(password) {
  const normalized = String(password).toLowerCase();
  if (COMMON_PASSWORDS.has(normalized)) return true;
  // Variantes tipo "password2024!" o "123456789a": base común con sufijo corto.
  const stripped = normalized.replace(/[\d!@#$%^&*._-]+$/, '');
  return stripped.length >= 4 && COMMON_PASSWORDS.has(stripped);
}

function containsPersonalData(password, { email = '', nombreCompleto = '' } = {}) {
  const value = String(password).toLowerCase();
  const localPart = String(email).split('@')[0].toLowerCase();
  const tokens = [localPart, ...String(nombreCompleto).toLowerCase().split(/\s+/)].filter((t) => t.length >= 4);
  return tokens.some((token) => value.includes(token));
}

/** Devuelve { valid, results, score } con el detalle de cada regla para pintar el checklist. */
export function evaluatePassword(password, context = {}) {
  const value = String(password ?? '');
  const results = PASSWORD_RULES.map((rule) => ({ id: rule.id, label: rule.label, ok: rule.test(value, context) }));
  const passed = results.filter((r) => r.ok).length;
  return { valid: passed === results.length, results, score: passed / results.length };
}

export function validatePassword(password, context) {
  const { valid, results } = evaluatePassword(password, context);
  return { valid, errors: results.filter((r) => !r.ok).map((r) => r.label) };
}
