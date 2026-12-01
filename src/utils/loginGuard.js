/*
 * Bloqueo temporal tras intentos fallidos de inicio de sesión con correo.
 * Es una capa de interfaz (desalienta fuerza bruta desde el mismo navegador); la protección
 * real del lado servidor la aplica Firebase con auth/too-many-requests.
 */
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_DURATION_MS = 5 * 60 * 1000;
const STORAGE_KEY = 'bp_login_guard_v1';

function safeStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readState(storage) {
  try {
    return JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}') || {};
  } catch {
    return {};
  }
}

function writeState(storage, state) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // almacenamiento no disponible: el bloqueo de Firebase sigue vigente
  }
}

const keyOf = (email) => String(email ?? '').trim().toLowerCase();

export function createLoginGuard({ storage = safeStorage(), now = () => Date.now() } = {}) {
  return {
    /** Milisegundos restantes de bloqueo (0 si no está bloqueado). */
    getLockRemainingMs(email) {
      const entry = readState(storage)[keyOf(email)];
      if (!entry?.lockedUntil) return 0;
      return Math.max(0, entry.lockedUntil - now());
    },
    /** Registra un fallo; devuelve { attempts, locked, remainingAttempts }. */
    registerFailure(email) {
      const state = readState(storage);
      const key = keyOf(email);
      const entry = state[key] ?? { attempts: 0, lockedUntil: 0 };
      if (entry.lockedUntil && entry.lockedUntil <= now()) {
        entry.attempts = 0;
        entry.lockedUntil = 0;
      }
      entry.attempts += 1;
      if (entry.attempts >= MAX_FAILED_ATTEMPTS) {
        entry.lockedUntil = now() + LOCK_DURATION_MS;
        entry.attempts = 0;
      }
      state[key] = entry;
      writeState(storage, state);
      return { attempts: entry.attempts, locked: entry.lockedUntil > now(), remainingAttempts: MAX_FAILED_ATTEMPTS - entry.attempts };
    },
    clear(email) {
      const state = readState(storage);
      delete state[keyOf(email)];
      writeState(storage, state);
    },
  };
}

export const loginGuard = createLoginGuard();

export function formatRemaining(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}
