import {
  EmailAuthProvider,
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { formatRemaining, loginGuard, MAX_FAILED_ATTEMPTS } from '../utils/loginGuard';
import { validatePassword } from '../utils/passwordPolicy';
import { isValidEmail } from '../utils/validators';

// La sesión vive solo mientras la pestaña esté abierta (no queda abierta en equipos compartidos).
setPersistence(auth, browserSessionPersistence).catch((error) => console.error('[auth] No se pudo fijar la persistencia de sesión:', error));

/** IDs de proveedor tal como los registra Firebase. */
export const PROVIDER_IDS = Object.freeze({
  EMAIL: EmailAuthProvider.PROVIDER_ID, // 'password'
  GOOGLE: GoogleAuthProvider.PROVIDER_ID, // 'google.com'
  GITHUB: GithubAuthProvider.PROVIDER_ID, // 'github.com'
  MICROSOFT: 'microsoft.com',
  APPLE: 'apple.com',
});

export class AuthServiceError extends Error {
  constructor(message, code = 'auth/custom') {
    super(message);
    this.name = 'AuthServiceError';
    this.code = code;
  }
}

const AUTH_ERROR_MESSAGES = {
  'auth/invalid-email': 'El correo electrónico no es válido.',
  'auth/missing-password': 'Ingresa tu contraseña.',
  'auth/weak-password': 'La contraseña es demasiado débil. Usa al menos 12 caracteres con mayúsculas, minúsculas y números.',
  'auth/email-already-in-use': 'Ya existe una cuenta con este correo.',
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'No existe una cuenta con este correo.',
  'auth/user-disabled': 'Esta cuenta fue deshabilitada.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'auth/popup-closed-by-user': 'Cerraste la ventana de inicio de sesión antes de terminar.',
  'auth/cancelled-popup-request': 'Se canceló la solicitud anterior de inicio de sesión.',
  'auth/popup-blocked': 'El navegador bloqueó la ventana emergente. Permite pop-ups para este sitio.',
  'auth/account-exists-with-different-credential':
    'Ya existe una cuenta con este correo usando otro método. Inicia sesión con el método original.',
  'auth/operation-not-allowed': 'Método no permitido: actívalo en Firebase (Authentication › Sign-in method).',
  'auth/app-not-authorized': 'La app no está autorizada para usar Firebase Auth con esta clave de API (revisa restricciones de la API key).',
  'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase (Authentication › Settings › Authorized domains).',
  'auth/network-request-failed': 'Error de red. Verifica tu conexión a internet.',
  'auth/internal-error': 'Error interno de autenticación. Inténtalo de nuevo.',
};

export function getAuthErrorMessage(error) {
  if (error instanceof AuthServiceError) return error.message;
  if (error?.code) console.error(`[auth] ${error.code}:`, error.message);
  const known = AUTH_ERROR_MESSAGES[error?.code];
  if (known) return known;
  return error?.code ? `${error.code}: ${error.message ?? 'error de autenticación'}` : (error?.message ?? 'No se pudo completar la autenticación.');
}

/* ------------------------------------------------------------------ */
/* Roles (colección "usuarios") y ficha de lector                      */
/* ------------------------------------------------------------------ */

export const ROLES = Object.freeze({
  LECTOR: 'lector',
  BIBLIOTECARIO: 'bibliotecario',
  ADMIN: 'admin',
});

export const ROLE_LABELS = Object.freeze({
  lector: 'Lector',
  bibliotecario: 'Bibliotecario',
  admin: 'Administrador',
});

export const isStaffRole = (rol) => rol === ROLES.BIBLIOTECARIO || rol === ROLES.ADMIN;

function resolveDisplayName(user) {
  if (user.displayName) return user.displayName;
  if (user.email) return user.email.split('@')[0];
  return 'Lector';
}

/**
 * Crea lectores/{uid} si no existe; si existe, solo actualiza nombre/correo/teléfono
 * para no reiniciar prestamosActivos ni el estado de cuenta (las reglas tampoco lo permiten).
 */
async function upsertLectorFromUser(user) {
  const lectorRef = doc(db, 'lectores', user.uid);

  await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(lectorRef);
    const nombreCompleto = resolveDisplayName(user);
    const correo = (user.email ?? '').toLowerCase();
    const telefono = user.phoneNumber ?? '';

    if (!snapshot.exists()) {
      tx.set(lectorRef, {
        nombreCompleto,
        dni: '',
        correo,
        telefono,
        direccion: '',
        fechaRegistro: serverTimestamp(),
        prestamosActivos: 0,
        estadoCuenta: 'activo',
      });
      return;
    }

    const actual = snapshot.data();
    // Con DNI registrado, la ficha la administra el personal: no se sobrescribe desde la cuenta.
    if (actual.dni) return;
    const cambios = {};
    if (user.displayName && actual.nombreCompleto !== user.displayName) cambios.nombreCompleto = user.displayName;
    if (correo && actual.correo !== correo) cambios.correo = correo;
    if (telefono && !actual.telefono) cambios.telefono = telefono;
    if (Object.keys(cambios).length > 0) tx.update(lectorRef, cambios);
  });
}

/** El personal no debe figurar como lector: se retira su ficha si no tiene préstamos abiertos. */
async function removeStaffLectorProfile(uid) {
  const lectorRef = doc(db, 'lectores', uid);
  await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(lectorRef);
    if (snapshot.exists() && (snapshot.data().prestamosActivos ?? 0) === 0) tx.delete(lectorRef);
  });
}

/**
 * Garantiza usuarios/{uid}. Todo usuario nuevo nace como "lector" (las reglas impiden
 * autoasignarse otro rol). Devuelve el rol actual.
 */
export async function ensureUserProfile(user) {
  if (!user) return null;
  const usuarioRef = doc(db, 'usuarios', user.uid);
  const nombre = resolveDisplayName(user);
  const correo = (user.email ?? '').toLowerCase();

  const rol = await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(usuarioRef);
    if (!snapshot.exists()) {
      tx.set(usuarioRef, { nombre, correo, rol: ROLES.LECTOR, creadoEn: serverTimestamp() });
      return ROLES.LECTOR;
    }
    const actual = snapshot.data();
    const cambios = {};
    if (user.displayName && actual.nombre !== user.displayName) cambios.nombre = user.displayName;
    if (correo && actual.correo !== correo) cambios.correo = correo;
    if (Object.keys(cambios).length > 0) tx.update(usuarioRef, cambios);
    return actual.rol ?? ROLES.LECTOR;
  });

  if (rol === ROLES.LECTOR) {
    await upsertLectorFromUser(user);
  } else {
    await removeStaffLectorProfile(user.uid).catch((error) =>
      console.warn('[auth] No se pudo retirar la ficha de lector del personal:', error?.code),
    );
  }
  return rol;
}

/** Escucha el rol en tiempo real (si un admin lo cambia, la interfaz se adapta sin recargar). */
export function subscribeToUserRole(uid, onRole, onError) {
  return onSnapshot(
    doc(db, 'usuarios', uid),
    (snapshot) => onRole(snapshot.exists() ? (snapshot.data().rol ?? ROLES.LECTOR) : null),
    (error) => onError?.(error),
  );
}

export function subscribeToAuthChanges(callback) {
  return onAuthStateChanged(auth, callback);
}

/* ------------------------------------------------------------------ */
/* Correo / Contraseña (EmailAuthProvider)                             */
/* ------------------------------------------------------------------ */

export async function registerWithEmail({ nombreCompleto, email, password }) {
  const nombre = String(nombreCompleto ?? '').trim();
  if (nombre.length < 3) throw new AuthServiceError('Ingresa tu nombre completo (mínimo 3 caracteres).', 'auth/invalid-name');
  if (!isValidEmail(email)) throw new AuthServiceError(AUTH_ERROR_MESSAGES['auth/invalid-email'], 'auth/invalid-email');
  const policy = validatePassword(password, { email, nombreCompleto: nombre });
  if (!policy.valid) {
    throw new AuthServiceError(`Contraseña insegura. Falta: ${policy.errors.join('; ').toLowerCase()}.`, 'auth/weak-password');
  }

  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(user, { displayName: nombre });
  await sendVerificationSafely(user);
  // El perfil (usuarios/ y lectores/) se crea recién al verificar el correo: las reglas lo exigen.
  return user;
}

export async function loginWithEmail({ email, password }) {
  if (!isValidEmail(email)) throw new AuthServiceError(AUTH_ERROR_MESSAGES['auth/invalid-email'], 'auth/invalid-email');
  if (!password) throw new AuthServiceError(AUTH_ERROR_MESSAGES['auth/missing-password'], 'auth/missing-password');
  const remaining = loginGuard.getLockRemainingMs(email);
  if (remaining > 0) {
    throw new AuthServiceError(`Demasiados intentos fallidos. Vuelve a intentarlo en ${formatRemaining(remaining)}.`, 'auth/client-locked');
  }
  try {
    const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
    loginGuard.clear(email);
    return user;
  } catch (error) {
    if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(error?.code)) {
      const { locked, remainingAttempts } = loginGuard.registerFailure(email);
      if (locked) {
        throw new AuthServiceError(`Superaste ${MAX_FAILED_ATTEMPTS} intentos fallidos. Acceso bloqueado por ${formatRemaining(loginGuard.getLockRemainingMs(email))}.`, 'auth/client-locked');
      }
      throw new AuthServiceError(`Correo o contraseña incorrectos. Te quedan ${remainingAttempts} intento(s) antes del bloqueo temporal.`, error.code);
    }
    throw error;
  }
}

async function sendVerificationSafely(user) {
  try {
    await sendEmailVerification(user);
  } catch (error) {
    // La cuenta ya existe; el usuario puede pedir el reenvío desde la pantalla de verificación.
    console.error('[auth] No se pudo enviar el correo de verificación:', error?.code, error?.message);
  }
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) throw new AuthServiceError('No hay una sesión activa.', 'auth/no-current-user');
  await sendEmailVerification(auth.currentUser);
}

/** Relee el usuario desde Firebase (para detectar que ya verificó su correo). */
export async function reloadCurrentUser() {
  if (auth.currentUser) await reload(auth.currentUser);
  return auth.currentUser;
}

/** Las cuentas con contraseña exigen correo verificado; Google, teléfono, etc. ya vienen verificados por el proveedor. */
export function requiresEmailVerification(user) {
  return Boolean(user) && !user.emailVerified && user.providerData.some((p) => p.providerId === PROVIDER_IDS.EMAIL);
}

export async function resetPassword(email) {
  if (!isValidEmail(email)) throw new AuthServiceError('Escribe un correo válido para recuperar tu contraseña.', 'auth/invalid-email');
  await sendPasswordResetEmail(auth, email.trim());
}

/* ------------------------------------------------------------------ */
/* Proveedores OAuth con signInWithPopup                               */
/* ------------------------------------------------------------------ */

const OAUTH_PROVIDER_FACTORIES = {
  [PROVIDER_IDS.GOOGLE]: () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return provider;
  },
  [PROVIDER_IDS.GITHUB]: () => {
    const provider = new GithubAuthProvider();
    provider.addScope('read:user');
    provider.addScope('user:email');
    return provider;
  },
  [PROVIDER_IDS.MICROSOFT]: () => {
    const provider = new OAuthProvider(PROVIDER_IDS.MICROSOFT);
    provider.setCustomParameters({ prompt: 'select_account' });
    provider.addScope('User.Read');
    return provider;
  },
  [PROVIDER_IDS.APPLE]: () => {
    const provider = new OAuthProvider(PROVIDER_IDS.APPLE);
    provider.addScope('email');
    provider.addScope('name');
    provider.setCustomParameters({ locale: 'es_ES' });
    return provider;
  },
};

export async function loginWithProvider(providerId) {
  const factory = OAUTH_PROVIDER_FACTORIES[providerId];
  if (!factory) throw new AuthServiceError(`Proveedor no soportado: ${providerId}`, 'auth/unsupported-provider');

  const { user } = await signInWithPopup(auth, factory());
  return user;
}

export const loginWithGoogle = () => loginWithProvider(PROVIDER_IDS.GOOGLE);
export const loginWithGithub = () => loginWithProvider(PROVIDER_IDS.GITHUB);
export const loginWithMicrosoft = () => loginWithProvider(PROVIDER_IDS.MICROSOFT);
export const loginWithApple = () => loginWithProvider(PROVIDER_IDS.APPLE);

/* ------------------------------------------------------------------ */
/* Cierre de sesión                                                    */
/* ------------------------------------------------------------------ */

export async function logout() {
  await signOut(auth);
}
