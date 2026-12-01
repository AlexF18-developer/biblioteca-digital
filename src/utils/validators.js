const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}){1,2}$/;

export const onlyDigits = (value = '') => String(value).replace(/\D/g, '');

export function isValidEmail(value) {
  return EMAIL_REGEX.test(String(value).trim());
}

/** Valida ISBN-13 (con o sin guiones) incluyendo dígito de control. */
export function isValidIsbn13(value) {
  const digits = onlyDigits(value);
  if (digits.length !== 13) return false;
  const sum = [...digits].reduce((acc, char, index) => acc + Number(char) * (index % 2 === 0 ? 1 : 3), 0);
  return sum % 10 === 0;
}

/** Normaliza a formato '978-0132350884'. */
export function formatIsbn(value) {
  const digits = onlyDigits(value);
  return digits.length === 13 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : String(value).trim();
}

export function isHexColor(value) {
  return HEX_COLOR_REGEX.test(String(value).trim());
}

export function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Solo https: evita contenido mixto y enlaces externos sin cifrar (portadas e íconos). */
export function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidDni(value) {
  return /^\d{8}$/.test(String(value).trim());
}

export function isValidLocalPhone(value) {
  return /^\d{9}$/.test(String(value).trim());
}

/** Teléfono en formato E.164 requerido por Firebase Phone Auth (ej. +51987654321). */
export function isE164(value) {
  return /^\+[1-9]\d{7,14}$/.test(String(value).trim());
}
