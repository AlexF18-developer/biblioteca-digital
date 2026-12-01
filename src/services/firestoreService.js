import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { buildSeedData } from '../data/seedData';
import { buildOpenLibraryCoverUrl } from '../utils/covers';
import { addDays, toDate } from '../utils/format';
import { MAX_PRESTAMOS_POR_LECTOR, MAX_RENOVACIONES, estadoEfectivo, motivoNoPrestar, motivoNoRenovar } from '../utils/prestamoRules';
import {
  HORAS_RESERVA,
  generarCodigo,
  motivoNoReservar,
  normalizarCodigo,
  penalizacionNoRecogida,
  siguienteContadorCancelacion,
} from '../utils/reservaRules';
import { DESCRIPCIONES } from '../data/descripciones';
import { buildDemoExtra } from '../data/seedDemo';
import { formatIsbn, onlyDigits } from '../utils/validators';

export { MAX_PRESTAMOS_POR_LECTOR, MAX_RENOVACIONES, estadoEfectivo };

export const COLLECTIONS = Object.freeze({
  LIBROS: 'libros',
  LECTORES: 'lectores',
  PRESTAMOS: 'prestamos',
  CATEGORIAS: 'categorias',
  USUARIOS: 'usuarios',
  RESERVAS: 'reservas',
  UNICOS: 'unicos',
});

export const DIAS_PRESTAMO_DEFAULT = 14;
export const DIAS_RENOVACION = 7;

export class ServiceError extends Error {
  constructor(message, code = 'business-rule') {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
  }
}

const FIRESTORE_ERROR_MESSAGES = {
  'permission-denied': 'Firestore rechazó la operación. Revisa las reglas de seguridad (deben permitir usuarios autenticados).',
  unavailable: 'Sin conexión con Firestore. Verifica tu internet e inténtalo de nuevo.',
  'not-found': 'El documento solicitado ya no existe.',
  aborted: 'La operación entró en conflicto con otra transacción. Inténtalo de nuevo.',
  'failed-precondition': 'Firestore no está listo. Verifica que la base de datos esté creada en la consola de Firebase.',
  'resource-exhausted': 'Se alcanzó la cuota de Firestore. Inténtalo más tarde.',
};

/** Traduce cualquier error de Firestore/negocio a un mensaje legible en español. */
export function getErrorMessage(error) {
  if (error instanceof ServiceError) return error.message;
  return FIRESTORE_ERROR_MESSAGES[error?.code] ?? error?.message ?? 'Ocurrió un error inesperado.';
}

const colRef = (name) => collection(db, name);
const docRef = (name, id) => doc(db, name, id);

const estadoLibro = (stockDisponible) => (stockDisponible > 0 ? 'disponible' : 'agotado');

function requireText(value, fieldLabel) {
  const text = String(value ?? '').trim();
  if (!text) throw new ServiceError(`El campo "${fieldLabel}" es obligatorio.`, 'validation');
  return text;
}

function requireInt(value, fieldLabel, min = 0) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min) {
    throw new ServiceError(`El campo "${fieldLabel}" debe ser un entero mayor o igual a ${min}.`, 'validation');
  }
  return number;
}

async function existsWithField(collectionName, field, value, excludeId) {
  const snapshot = await getDocs(query(colRef(collectionName), where(field, '==', value), limit(2)));
  return snapshot.docs.some((d) => d.id !== excludeId);
}

/* ------------------------------------------------------------------ */
/* Índice de valores únicos (ISBN / DNI)                               */
/* ------------------------------------------------------------------ */
/*
 * La consulta previa (existsWithField) da un mensaje claro, pero no es atómica: dos registros
 * simultáneos podrían pasarla a la vez. Por eso, dentro de la transacción se "reserva" el valor en
 * unicos/{tipo}_{valor}. Si dos transacciones compiten, Firestore reintenta una y esta ve la reserva.
 */
const unicoRef = (tipo, valor) => docRef(COLLECTIONS.UNICOS, `${tipo}_${valor}`);

/** Lectura (debe ir antes de cualquier escritura de la transacción). */
async function leerUnico(tx, tipo, valor) {
  const ref = unicoRef(tipo, valor);
  const snap = await tx.get(ref);
  return { ref, ownerId: snap.exists() ? snap.data().ownerId : null };
}

function assertUnicoLibre(unico, ownerId, mensaje) {
  if (unico.ownerId && unico.ownerId !== ownerId) throw new ServiceError(mensaje, 'duplicate');
}

/* ------------------------------------------------------------------ */
/* Suscripciones en tiempo real                                        */
/* ------------------------------------------------------------------ */

/** Suscripción a una colección; `constraints` permite filtrar (p. ej. solo los préstamos del lector). */
export function subscribeToCollection(collectionName, onData, onError, constraints = []) {
  const source = constraints.length > 0 ? query(colRef(collectionName), ...constraints) : colRef(collectionName);
  return onSnapshot(
    source,
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })));
    },
    (error) => onError?.(error),
  );
}

/** Suscripción a un único documento, entregado como lista de 0 o 1 elementos. */
export function subscribeToDocAsList(collectionName, id, onData, onError) {
  return onSnapshot(
    docRef(collectionName, id),
    (snapshot) => onData(snapshot.exists() ? [{ id: snapshot.id, ...snapshot.data({ serverTimestamps: 'estimate' }) }] : []),
    (error) => onError?.(error),
  );
}

/* ------------------------------------------------------------------ */
/* CATEGORÍAS                                                          */
/* ------------------------------------------------------------------ */

function sanitizeCategoria(data) {
  return {
    nombre: requireText(data.nombre, 'Nombre'),
    descripcion: String(data.descripcion ?? '').trim(),
    iconoUrl: String(data.iconoUrl ?? '').trim() || '#B5532F',
    activo: Boolean(data.activo),
  };
}

export async function crearCategoria(data) {
  const payload = sanitizeCategoria(data);
  if (await existsWithField(COLLECTIONS.CATEGORIAS, 'nombre', payload.nombre)) {
    throw new ServiceError(`Ya existe una categoría llamada "${payload.nombre}".`, 'duplicate');
  }
  const ref = doc(colRef(COLLECTIONS.CATEGORIAS));
  const batch = writeBatch(db);
  batch.set(ref, { ...payload, cantidadLibros: 0 });
  await batch.commit();
  return ref.id;
}

export async function actualizarCategoria(id, data) {
  const payload = sanitizeCategoria(data);
  if (await existsWithField(COLLECTIONS.CATEGORIAS, 'nombre', payload.nombre, id)) {
    throw new ServiceError(`Ya existe una categoría llamada "${payload.nombre}".`, 'duplicate');
  }
  await updateDoc(docRef(COLLECTIONS.CATEGORIAS, id), payload);
}

export async function eliminarCategoria(id) {
  await runTransaction(db, async (tx) => {
    const ref = docRef(COLLECTIONS.CATEGORIAS, id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new ServiceError('La categoría ya no existe.', 'not-found');
    if ((snap.data().cantidadLibros ?? 0) > 0) {
      throw new ServiceError('No se puede eliminar: la categoría todavía tiene libros asignados.');
    }
    tx.delete(ref);
  });
}

/* ------------------------------------------------------------------ */
/* LIBROS                                                              */
/* ------------------------------------------------------------------ */

const OPEN_LIBRARY_ISBN_PREFIX = 'https://covers.openlibrary.org/b/isbn/';

/** Sin URL (o con una URL de Open Library de otro ISBN) se genera la portada desde el ISBN actual. */
function resolvePortadaUrl(portadaUrl, isbnDigits) {
  const url = String(portadaUrl ?? '').trim();
  if (!url || url.startsWith(OPEN_LIBRARY_ISBN_PREFIX)) return buildOpenLibraryCoverUrl(isbnDigits);
  return url;
}

function sanitizeLibro(data) {
  const isbnDigits = onlyDigits(data.isbn);
  if (isbnDigits.length !== 13) throw new ServiceError('El ISBN debe tener 13 dígitos.', 'validation');
  const currentYear = new Date().getFullYear();
  const anioPublicacion = requireInt(data.anioPublicacion, 'Año de publicación', 1450);
  if (anioPublicacion > currentYear) {
    throw new ServiceError(`El año de publicación no puede ser mayor a ${currentYear}.`, 'validation');
  }
  return {
    titulo: requireText(data.titulo, 'Título'),
    autor: requireText(data.autor, 'Autor'),
    isbn: formatIsbn(isbnDigits),
    categoriaId: requireText(data.categoriaId, 'Categoría'),
    editorial: requireText(data.editorial, 'Editorial'),
    anioPublicacion,
    portadaUrl: resolvePortadaUrl(data.portadaUrl, isbnDigits),
    stockTotal: requireInt(data.stockTotal, 'Stock total', 1),
    descripcion: sanitizeDescripcion(data.descripcion),
  };
}

export const MAX_DESCRIPCION = 1500;

/** Descripción opcional: texto plano, sin espacios sobrantes y con tope de longitud. */
function sanitizeDescripcion(value) {
  const texto = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (texto.length > MAX_DESCRIPCION) {
    throw new ServiceError(`La descripción no puede superar los ${MAX_DESCRIPCION} caracteres.`, 'validation');
  }
  return texto;
}

/**
 * Agrega las descripciones de muestra a los libros del seed que aún no tienen una
 * (para bases cargadas antes de que existiera el campo). No toca descripciones escritas a mano.
 */
export async function completarDescripciones(libros) {
  const pendientes = libros.filter((libro) => DESCRIPCIONES[libro.id] && !libro.descripcion);
  if (pendientes.length === 0) return 0;
  const batch = writeBatch(db);
  pendientes.forEach((libro) => batch.update(docRef(COLLECTIONS.LIBROS, libro.id), { descripcion: DESCRIPCIONES[libro.id] }));
  await batch.commit();
  return pendientes.length;
}

export async function crearLibro(data) {
  const payload = sanitizeLibro(data);
  if (await existsWithField(COLLECTIONS.LIBROS, 'isbn', payload.isbn)) {
    throw new ServiceError(`Ya existe un libro con el ISBN ${payload.isbn}.`, 'duplicate');
  }

  const libroRef = doc(colRef(COLLECTIONS.LIBROS));
  const isbnDigits = onlyDigits(payload.isbn);
  await runTransaction(db, async (tx) => {
    const categoriaRef = docRef(COLLECTIONS.CATEGORIAS, payload.categoriaId);
    const categoriaSnap = await tx.get(categoriaRef);
    const unico = await leerUnico(tx, 'isbn', isbnDigits);
    if (!categoriaSnap.exists()) throw new ServiceError('La categoría seleccionada no existe.', 'not-found');
    assertUnicoLibre(unico, libroRef.id, `Ya existe un libro con el ISBN ${payload.isbn}.`);

    tx.set(unico.ref, { tipo: 'isbn', ownerId: libroRef.id });
    tx.set(libroRef, {
      ...payload,
      stockDisponible: payload.stockTotal,
      estado: estadoLibro(payload.stockTotal),
    });
    tx.update(categoriaRef, { cantidadLibros: (categoriaSnap.data().cantidadLibros ?? 0) + 1 });
  });
  return libroRef.id;
}

export async function actualizarLibro(id, data) {
  const payload = sanitizeLibro(data);
  if (await existsWithField(COLLECTIONS.LIBROS, 'isbn', payload.isbn, id)) {
    throw new ServiceError(`Ya existe otro libro con el ISBN ${payload.isbn}.`, 'duplicate');
  }

  await runTransaction(db, async (tx) => {
    const libroRef = docRef(COLLECTIONS.LIBROS, id);
    const libroSnap = await tx.get(libroRef);
    if (!libroSnap.exists()) throw new ServiceError('El libro ya no existe.', 'not-found');
    const actual = libroSnap.data();

    const categoriaCambio = actual.categoriaId !== payload.categoriaId;
    const nuevaCategoriaRef = docRef(COLLECTIONS.CATEGORIAS, payload.categoriaId);
    const anteriorCategoriaRef = actual.categoriaId ? docRef(COLLECTIONS.CATEGORIAS, actual.categoriaId) : null;
    const nuevaCategoriaSnap = await tx.get(nuevaCategoriaRef);
    const anteriorCategoriaSnap = categoriaCambio && anteriorCategoriaRef ? await tx.get(anteriorCategoriaRef) : null;
    const isbnNuevo = onlyDigits(payload.isbn);
    const isbnAnterior = onlyDigits(actual.isbn);
    const unico = await leerUnico(tx, 'isbn', isbnNuevo);
    if (!nuevaCategoriaSnap.exists()) throw new ServiceError('La categoría seleccionada no existe.', 'not-found');
    assertUnicoLibre(unico, id, `Ya existe otro libro con el ISBN ${payload.isbn}.`);

    const prestados = (actual.stockTotal ?? 0) - (actual.stockDisponible ?? 0);
    if (payload.stockTotal < prestados) {
      throw new ServiceError(`El stock total no puede ser menor a los ${prestados} ejemplares prestados actualmente.`);
    }
    const stockDisponible = payload.stockTotal - prestados;

    tx.update(libroRef, { ...payload, stockDisponible, estado: estadoLibro(stockDisponible) });
    tx.set(unico.ref, { tipo: 'isbn', ownerId: id });
    if (isbnAnterior && isbnAnterior !== isbnNuevo) tx.delete(unicoRef('isbn', isbnAnterior));

    if (categoriaCambio) {
      tx.update(nuevaCategoriaRef, { cantidadLibros: (nuevaCategoriaSnap.data().cantidadLibros ?? 0) + 1 });
      if (anteriorCategoriaSnap?.exists()) {
        tx.update(anteriorCategoriaRef, {
          cantidadLibros: Math.max(0, (anteriorCategoriaSnap.data().cantidadLibros ?? 0) - 1),
        });
      }
    }
  });
}

export async function eliminarLibro(id) {
  await runTransaction(db, async (tx) => {
    const libroRef = docRef(COLLECTIONS.LIBROS, id);
    const libroSnap = await tx.get(libroRef);
    if (!libroSnap.exists()) throw new ServiceError('El libro ya no existe.', 'not-found');
    const libro = libroSnap.data();

    if ((libro.stockTotal ?? 0) - (libro.stockDisponible ?? 0) > 0) {
      throw new ServiceError('No se puede eliminar: el libro tiene ejemplares prestados.');
    }

    const categoriaRef = libro.categoriaId ? docRef(COLLECTIONS.CATEGORIAS, libro.categoriaId) : null;
    const categoriaSnap = categoriaRef ? await tx.get(categoriaRef) : null;

    tx.delete(libroRef);
    if (libro.isbn) tx.delete(unicoRef('isbn', onlyDigits(libro.isbn)));
    if (categoriaSnap?.exists()) {
      tx.update(categoriaRef, { cantidadLibros: Math.max(0, (categoriaSnap.data().cantidadLibros ?? 0) - 1) });
    }
  });
}

/* ------------------------------------------------------------------ */
/* LECTORES                                                            */
/* ------------------------------------------------------------------ */

function sanitizeLector(data) {
  const dni = String(data.dni ?? '').trim();
  if (!/^\d{8}$/.test(dni)) throw new ServiceError('El DNI debe tener 8 dígitos.', 'validation');
  const estadoCuenta = data.estadoCuenta === 'sancionado' ? 'sancionado' : 'activo';
  return {
    nombreCompleto: requireText(data.nombreCompleto, 'Nombre completo'),
    dni,
    correo: String(data.correo ?? '').trim().toLowerCase(),
    telefono: String(data.telefono ?? '').trim(),
    direccion: String(data.direccion ?? '').trim(),
    estadoCuenta,
  };
}

export async function crearLector(data) {
  const payload = sanitizeLector(data);
  if (await existsWithField(COLLECTIONS.LECTORES, 'dni', payload.dni)) {
    throw new ServiceError(`Ya existe un lector con el DNI ${payload.dni}.`, 'duplicate');
  }
  const ref = doc(colRef(COLLECTIONS.LECTORES));
  await runTransaction(db, async (tx) => {
    const unico = await leerUnico(tx, 'dni', payload.dni);
    assertUnicoLibre(unico, ref.id, `Ya existe un lector con el DNI ${payload.dni}.`);
    tx.set(unico.ref, { tipo: 'dni', ownerId: ref.id });
    tx.set(ref, { ...payload, fechaRegistro: serverTimestamp(), prestamosActivos: 0 });
  });
  return ref.id;
}

export async function actualizarLector(id, data) {
  const payload = sanitizeLector(data);
  if (await existsWithField(COLLECTIONS.LECTORES, 'dni', payload.dni, id)) {
    throw new ServiceError(`Ya existe otro lector con el DNI ${payload.dni}.`, 'duplicate');
  }
  await runTransaction(db, async (tx) => {
    const ref = docRef(COLLECTIONS.LECTORES, id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new ServiceError('El lector ya no existe.', 'not-found');
    const dniAnterior = snap.data().dni ?? '';
    const unico = await leerUnico(tx, 'dni', payload.dni);
    assertUnicoLibre(unico, id, `Ya existe otro lector con el DNI ${payload.dni}.`);
    tx.update(ref, payload);
    tx.set(unico.ref, { tipo: 'dni', ownerId: id });
    if (dniAnterior && dniAnterior !== payload.dni) tx.delete(unicoRef('dni', dniAnterior));
  });
}

export async function cambiarEstadoCuenta(id, estadoCuenta) {
  if (!['activo', 'sancionado'].includes(estadoCuenta)) {
    throw new ServiceError('Estado de cuenta inválido.', 'validation');
  }
  await updateDoc(docRef(COLLECTIONS.LECTORES, id), { estadoCuenta });
}

export async function eliminarLector(id) {
  await runTransaction(db, async (tx) => {
    const ref = docRef(COLLECTIONS.LECTORES, id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new ServiceError('El lector ya no existe.', 'not-found');
    if ((snap.data().prestamosActivos ?? 0) > 0) {
      throw new ServiceError('No se puede eliminar: el lector tiene préstamos activos.');
    }
    tx.delete(ref);
    if (snap.data().dni) tx.delete(unicoRef('dni', snap.data().dni));
  });
}

/* ------------------------------------------------------------------ */
/* PRÉSTAMOS (transacciones atómicas)                                  */
/* ------------------------------------------------------------------ */

/**
 * Préstamo atómico: valida stock y cuenta del lector, crea el préstamo,
 * descuenta stock (marca 'agotado' si llega a 0) y suma 1 a prestamosActivos.
 */
export async function registrarPrestamo({ libroId, lectorId, diasPrestamo = DIAS_PRESTAMO_DEFAULT, observaciones = '' }) {
  const dias = requireInt(diasPrestamo, 'Días de préstamo', 1);
  if (dias > 60) throw new ServiceError('El préstamo no puede superar los 60 días.', 'validation');
  requireText(libroId, 'Libro');
  requireText(lectorId, 'Lector');

  // Historial del lector (consulta previa: las transacciones web no admiten consultas).
  const historialSnap = await getDocs(query(colRef(COLLECTIONS.PRESTAMOS), where('lectorId', '==', lectorId)));
  const historial = historialSnap.docs.map((d) => d.data());
  const motivoPrevio = motivoNoPrestar({ historial, libroId });
  if (motivoPrevio) throw new ServiceError(motivoPrevio);

  const prestamoRef = doc(colRef(COLLECTIONS.PRESTAMOS));
  await runTransaction(db, async (tx) => {
    const libroRef = docRef(COLLECTIONS.LIBROS, libroId);
    const lectorRef = docRef(COLLECTIONS.LECTORES, lectorId);
    const [libroSnap, lectorSnap] = await Promise.all([tx.get(libroRef), tx.get(lectorRef)]);

    if (!libroSnap.exists()) throw new ServiceError('El libro no existe.', 'not-found');
    if (!lectorSnap.exists()) throw new ServiceError('El lector no existe.', 'not-found');

    const libro = libroSnap.data();
    const lector = lectorSnap.data();

    if ((libro.stockDisponible ?? 0) <= 0) throw new ServiceError(`"${libro.titulo}" no tiene ejemplares disponibles.`);
    if (lector.estadoCuenta !== 'activo') {
      throw new ServiceError(`${lector.nombreCompleto} tiene la cuenta sancionada y no puede recibir préstamos.`);
    }
    if (!lector.dni) {
      throw new ServiceError(`Completa los datos de ${lector.nombreCompleto} (DNI) en Lectores antes de entregarle un libro.`, 'validation');
    }
    // El contador se lee dentro de la transacción: este límite sí es atómico.
    const motivo = motivoNoPrestar({ historial, libroId, prestamosActivos: lector.prestamosActivos ?? 0 });
    if (motivo) throw new ServiceError(motivo);

    const nuevoStock = libro.stockDisponible - 1;
    tx.set(prestamoRef, {
      libroId,
      lectorId,
      fechaPrestamo: serverTimestamp(),
      fechaLimite: Timestamp.fromDate(addDays(new Date(), dias)),
      fechaDevolucion: null,
      renovaciones: 0,
      observaciones: String(observaciones).trim(),
      estado: 'activo',
      registradoPor: auth.currentUser?.uid ?? null, // trazabilidad: quién registró el préstamo
    });
    tx.update(libroRef, { stockDisponible: nuevoStock, estado: estadoLibro(nuevoStock) });
    tx.update(lectorRef, { prestamosActivos: (lector.prestamosActivos ?? 0) + 1 });
  });
  return prestamoRef.id;
}

/**
 * Devolución atómica: cierra el préstamo con serverTimestamp, repone stock
 * (estado 'disponible') y resta 1 a prestamosActivos del lector.
 */
export async function registrarDevolucion(prestamoId, observaciones = '') {
  await runTransaction(db, async (tx) => {
    const prestamoRef = docRef(COLLECTIONS.PRESTAMOS, prestamoId);
    const prestamoSnap = await tx.get(prestamoRef);
    if (!prestamoSnap.exists()) throw new ServiceError('El préstamo no existe.', 'not-found');
    const prestamo = prestamoSnap.data();
    if (prestamo.estado === 'devuelto') throw new ServiceError('Este préstamo ya fue devuelto.');

    const libroRef = docRef(COLLECTIONS.LIBROS, prestamo.libroId);
    const lectorRef = docRef(COLLECTIONS.LECTORES, prestamo.lectorId);
    const [libroSnap, lectorSnap] = await Promise.all([tx.get(libroRef), tx.get(lectorRef)]);

    const notaRecepcion = String(observaciones).trim();
    const observacionesFinales = [prestamo.observaciones, notaRecepcion && `Devolución: ${notaRecepcion}`]
      .filter(Boolean)
      .join(' | ');

    tx.update(prestamoRef, {
      fechaDevolucion: serverTimestamp(),
      estado: 'devuelto',
      observaciones: observacionesFinales,
      devueltoPor: auth.currentUser?.uid ?? null,
    });

    if (libroSnap.exists()) {
      const libro = libroSnap.data();
      const nuevoStock = Math.min((libro.stockDisponible ?? 0) + 1, libro.stockTotal ?? Infinity);
      tx.update(libroRef, { stockDisponible: nuevoStock, estado: estadoLibro(nuevoStock) });
    }
    if (lectorSnap.exists()) {
      tx.update(lectorRef, { prestamosActivos: Math.max(0, (lectorSnap.data().prestamosActivos ?? 0) - 1) });
    }
  });
}

/** Renovación: +1 a renovaciones y +7 días a fechaLimite, solo en préstamos activos, no vencidos y con renovaciones disponibles. */
export async function renovarPrestamo(prestamoId) {
  await runTransaction(db, async (tx) => {
    const prestamoRef = docRef(COLLECTIONS.PRESTAMOS, prestamoId);
    const snap = await tx.get(prestamoRef);
    if (!snap.exists()) throw new ServiceError('El préstamo no existe.', 'not-found');
    const prestamo = snap.data();

    const motivo = motivoNoRenovar(prestamo);
    if (motivo) throw new ServiceError(motivo);
    const fechaLimite = toDate(prestamo.fechaLimite) ?? new Date();

    tx.update(prestamoRef, {
      renovaciones: (prestamo.renovaciones ?? 0) + 1,
      fechaLimite: Timestamp.fromDate(addDays(fechaLimite, DIAS_RENOVACION)),
    });
  });
}

export async function actualizarObservacionesPrestamo(prestamoId, observaciones) {
  await updateDoc(docRef(COLLECTIONS.PRESTAMOS, prestamoId), { observaciones: String(observaciones ?? '').trim() });
}

/** Solo se permite eliminar préstamos ya devueltos (historial) para no romper el inventario. */
export async function eliminarPrestamo(prestamoId) {
  await runTransaction(db, async (tx) => {
    const ref = docRef(COLLECTIONS.PRESTAMOS, prestamoId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new ServiceError('El préstamo ya no existe.', 'not-found');
    if (snap.data().estado !== 'devuelto') {
      throw new ServiceError('Solo se pueden eliminar préstamos devueltos. Registra primero la devolución.');
    }
    tx.delete(ref);
  });
}

/* ------------------------------------------------------------------ */
/* SEED                                                                */
/* ------------------------------------------------------------------ */

/**
 * Carga datos iniciales con IDs fijos. Solo se permite con el catálogo vacío: sobre una base en uso
 * sobrescribiría stock y contadores y descuadraría los préstamos reales.
 */
export async function seedDatabase() {
  const existentes = await getDocs(query(colRef(COLLECTIONS.LIBROS), limit(1)));
  if (!existentes.empty) {
    throw new ServiceError('El catálogo ya tiene libros: el seed solo se puede cargar en una base vacía.');
  }

  const { categorias, libros, lectores, prestamos } = buildSeedData();
  const batch = writeBatch(db);

  categorias.forEach(({ id, ...data }) => batch.set(docRef(COLLECTIONS.CATEGORIAS, id), data));
  libros.forEach(({ id, ...data }) => {
    batch.set(docRef(COLLECTIONS.LIBROS, id), data);
    batch.set(unicoRef('isbn', onlyDigits(data.isbn)), { tipo: 'isbn', ownerId: id });
  });
  lectores.forEach(({ id, ...data }) => {
    batch.set(docRef(COLLECTIONS.LECTORES, id), data);
    batch.set(unicoRef('dni', data.dni), { tipo: 'dni', ownerId: id });
  });
  prestamos.forEach(({ id, ...data }) => batch.set(docRef(COLLECTIONS.PRESTAMOS, id), data));

  await batch.commit();
  const extra = await ampliarDatosDemo();
  return {
    categorias: categorias.length,
    libros: libros.length,
    lectores: lectores.length + extra.lectores,
    prestamos: prestamos.length + extra.prestamos,
    reservas: extra.reservas,
  };
}

/** Lector "testigo": si existe, los datos ampliados ya se cargaron. */
const DEMO_MARCA = 'lec-007';

export async function datosDemoCargados() {
  return (await getDoc(docRef(COLLECTIONS.LECTORES, DEMO_MARCA))).exists();
}

/**
 * Seeder de datos ampliados sobre una base que ya tiene el catálogo: 14 lectores más, ~55 préstamos
 * de historial (5 meses), préstamos activos / por vencer / atrasados y reservas en todos los estados.
 * No modifica lo existente salvo el stock de los libros que reciben préstamos o reservas nuevas.
 * Se ejecuta una sola vez (usa lectores/lec-007 como marca).
 */
export async function ampliarDatosDemo() {
  if (await datosDemoCargados()) {
    throw new ServiceError('Los datos de ejemplo ampliados ya están cargados.');
  }
  const [librosSnap, lectoresSnap] = await Promise.all([getDocs(colRef(COLLECTIONS.LIBROS)), getDocs(colRef(COLLECTIONS.LECTORES))]);
  if (librosSnap.empty) throw new ServiceError('Primero carga el catálogo de libros.');

  const libros = librosSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const lectoresExistentes = lectoresSnap.docs.map((d) => ({ id: d.id }));
  const demo = buildDemoExtra({ now: new Date(), libros, lectoresExistentes });
  const ts = (date) => (date ? Timestamp.fromDate(date) : null);
  const registradoPor = auth.currentUser?.uid ?? null;

  const batch = writeBatch(db);
  demo.lectores.forEach(({ id, fechaRegistro, ...lector }) => {
    batch.set(docRef(COLLECTIONS.LECTORES, id), { ...lector, fechaRegistro: ts(fechaRegistro) });
    batch.set(unicoRef('dni', lector.dni), { tipo: 'dni', ownerId: id });
  });
  demo.prestamos.forEach(({ id, fechaPrestamo, fechaLimite, fechaDevolucion, ...prestamo }) => {
    batch.set(docRef(COLLECTIONS.PRESTAMOS, id), {
      ...prestamo,
      fechaPrestamo: ts(fechaPrestamo),
      fechaLimite: ts(fechaLimite),
      fechaDevolucion: ts(fechaDevolucion),
      registradoPor,
      ...(prestamo.estado === 'devuelto' && { devueltoPor: registradoPor }),
    });
  });
  demo.reservas.forEach(({ codigo, creadaEn, expiraEn, entregadaEn, canceladaEn, ...reserva }) => {
    batch.set(reservaRef(codigo), {
      codigo,
      ...reserva,
      creadaEn: ts(creadaEn),
      expiraEn: ts(expiraEn),
      ...(entregadaEn && { entregadaEn: ts(entregadaEn), entregadaPor: registradoPor }),
      ...(canceladaEn && { canceladaEn: ts(canceladaEn), canceladaPor: reserva.lectorId }),
    });
  });
  const librosById = new Map(libros.map((l) => [l.id, l]));
  demo.descuentos.forEach((cantidad, libroId) => {
    const nuevoStock = (librosById.get(libroId).stockDisponible ?? 0) - cantidad;
    batch.update(docRef(COLLECTIONS.LIBROS, libroId), { stockDisponible: nuevoStock, estado: estadoLibro(nuevoStock) });
  });
  await batch.commit();

  return { lectores: demo.lectores.length, prestamos: demo.prestamos.length, reservas: demo.reservas.length };
}

/* ------------------------------------------------------------------ */
/* USUARIOS Y ROLES (solo admin)                                       */
/* ------------------------------------------------------------------ */

const ROLES_VALIDOS = ['lector', 'bibliotecario', 'admin'];

export function subscribeToUsuarios(onData, onError) {
  return subscribeToCollection(COLLECTIONS.USUARIOS, onData, onError);
}

/**
 * Cambia el rol de otro usuario y deja constancia de quién y cuándo lo cambió.
 * Al pasar a personal se retira su ficha de lector (si no tiene préstamos abiertos);
 * al volver a lector, su ficha se recrea sola en su próximo inicio de sesión.
 */
export async function cambiarRolUsuario(uid, rol) {
  if (!ROLES_VALIDOS.includes(rol)) throw new ServiceError('Rol inválido.', 'validation');
  if (uid === auth.currentUser?.uid) throw new ServiceError('No puedes cambiar tu propio rol.', 'validation');

  await runTransaction(db, async (tx) => {
    const usuarioRef = docRef(COLLECTIONS.USUARIOS, uid);
    const lectorRef = docRef(COLLECTIONS.LECTORES, uid);
    const [usuarioSnap, lectorSnap] = await Promise.all([tx.get(usuarioRef), tx.get(lectorRef)]);
    if (!usuarioSnap.exists()) throw new ServiceError('El usuario ya no existe.', 'not-found');

    const esPersonal = rol !== 'lector';
    if (esPersonal && lectorSnap.exists() && (lectorSnap.data().prestamosActivos ?? 0) > 0) {
      throw new ServiceError('Este usuario tiene préstamos abiertos como lector: registra primero la devolución.');
    }

    tx.update(usuarioRef, { rol, rolActualizadoPor: auth.currentUser?.uid ?? null, rolActualizadoEn: serverTimestamp() });
    if (esPersonal && lectorSnap.exists()) tx.delete(lectorRef);
  });
}

/* ------------------------------------------------------------------ */
/* RESERVAS (el lector aparta un ejemplar y recibe un código)          */
/* ------------------------------------------------------------------ */
/*
 * reservas/{codigo}: el código es el ID del documento, así es único por construcción.
 * Crear una reserva descuenta 1 de stockDisponible en la MISMA transacción (el ejemplar queda
 * apartado). Cancelarla lo devuelve. Entregarla la convierte en préstamo sin volver a tocar el stock.
 * firestore.rules exige que reserva y stock cambien juntos.
 */

const reservaRef = (codigo) => docRef(COLLECTIONS.RESERVAS, codigo);

/** El lector actual reserva un ejemplar. Devuelve el código generado. */
export async function crearReserva(libroId) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new ServiceError('Inicia sesión para reservar.', 'unauthenticated');
  requireText(libroId, 'Libro');

  // Consultas previas (las transacciones web no admiten consultas). Las reglas solo dejan ver lo propio.
  const [reservasSnap, prestamosSnap] = await Promise.all([
    getDocs(query(colRef(COLLECTIONS.RESERVAS), where('lectorId', '==', uid))),
    getDocs(query(colRef(COLLECTIONS.PRESTAMOS), where('lectorId', '==', uid))),
  ]);
  const reservas = reservasSnap.docs.map((d) => d.data());
  const prestamos = prestamosSnap.docs.map((d) => d.data());

  for (let intento = 0; intento < 3; intento += 1) {
    const codigo = generarCodigo();
    const libroRef = docRef(COLLECTIONS.LIBROS, libroId);
    const lectorRef = docRef(COLLECTIONS.LECTORES, uid);
    try {
      await runTransaction(db, async (tx) => {
        const [libroSnap, lectorSnap, reservaSnap] = await Promise.all([
          tx.get(libroRef),
          tx.get(lectorRef),
          tx.get(reservaRef(codigo)),
        ]);
        if (reservaSnap.exists()) throw new ServiceError('codigo-repetido', 'retry');
        if (!libroSnap.exists()) throw new ServiceError('El libro ya no existe.', 'not-found');
        if (!lectorSnap.exists()) throw new ServiceError('Tu ficha de lector aún no está lista. Vuelve a iniciar sesión.', 'not-found');

        const libro = libroSnap.data();
        const motivo = motivoNoReservar({
          libroId,
          reservas,
          prestamos,
          stockDisponible: libro.stockDisponible ?? 0,
          estadoCuenta: lectorSnap.data().estadoCuenta,
          lector: lectorSnap.data(), // bloqueos por no recoger y por cancelar demasiado
        });
        if (motivo) throw new ServiceError(motivo);

        const nuevoStock = libro.stockDisponible - 1;
        tx.set(reservaRef(codigo), {
          codigo,
          libroId,
          lectorId: uid,
          estado: 'pendiente',
          creadaEn: serverTimestamp(),
          expiraEn: Timestamp.fromMillis(Date.now() + HORAS_RESERVA * 60 * 60 * 1000),
        });
        tx.update(libroRef, { stockDisponible: nuevoStock, estado: estadoLibro(nuevoStock), ultimaReserva: codigo });
      });
      return codigo;
    } catch (error) {
      if (error?.code !== 'retry') throw error;
    }
  }
  throw new ServiceError('No se pudo generar un código de reserva. Inténtalo de nuevo.');
}

/**
 * Cancela una reserva pendiente y devuelve el ejemplar al stock.
 * - El lector solo puede cancelar la suya y ANTES de que venza (si no, esquivaría la penalización);
 *   cada cancelación suma a su contador de 24 h (máx. 3 antes de quedar sin poder reservar).
 * - El personal puede cancelar cualquiera sin afectar contadores.
 */
export async function cancelarReserva(codigoTexto) {
  const codigo = normalizarCodigo(codigoTexto);
  const uid = auth.currentUser?.uid ?? null;
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(reservaRef(codigo));
    if (!snap.exists()) throw new ServiceError(`No existe la reserva ${codigo}.`, 'not-found');
    const reserva = snap.data();
    if (reserva.estado !== 'pendiente') throw new ServiceError('Esta reserva ya no está pendiente.');

    const esPropia = reserva.lectorId === uid;
    if (esPropia && (toDate(reserva.expiraEn)?.getTime() ?? Infinity) < Date.now()) {
      throw new ServiceError('La reserva ya venció: se liberará automáticamente como "no recogida".');
    }

    const libroRef = docRef(COLLECTIONS.LIBROS, reserva.libroId);
    const lectorRef = docRef(COLLECTIONS.LECTORES, reserva.lectorId);
    const [libroSnap, lectorSnap] = await Promise.all([tx.get(libroRef), esPropia ? tx.get(lectorRef) : Promise.resolve(null)]);

    tx.update(reservaRef(codigo), { estado: 'cancelada', canceladaPor: uid, canceladaEn: serverTimestamp() });
    if (libroSnap.exists()) {
      const libro = libroSnap.data();
      const nuevoStock = Math.min((libro.stockDisponible ?? 0) + 1, libro.stockTotal ?? 0);
      tx.update(libroRef, { stockDisponible: nuevoStock, estado: estadoLibro(nuevoStock), ultimaReserva: codigo });
    }
    if (esPropia && lectorSnap?.exists()) {
      const siguiente = siguienteContadorCancelacion(lectorSnap.data());
      tx.update(lectorRef, siguiente.reinicia
        ? { cancelacionesVentana: serverTimestamp(), cancelacionesConteo: 1 }
        : { cancelacionesConteo: siguiente.conteo });
    }
  });
}

/**
 * Libera una reserva vencida y no recogida: el ejemplar vuelve al stock, la reserva queda como
 * 'no_recogida' y se penaliza al lector (2 en 30 días = 7 días sin poder reservar). Solo personal.
 * Devuelve true si se aplicó un bloqueo.
 */
export async function liberarReservaVencida(codigoTexto) {
  const codigo = normalizarCodigo(codigoTexto);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(reservaRef(codigo));
    if (!snap.exists()) throw new ServiceError(`No existe la reserva ${codigo}.`, 'not-found');
    const reserva = snap.data();
    if (reserva.estado !== 'pendiente') throw new ServiceError('Esta reserva ya no está pendiente.');
    if ((toDate(reserva.expiraEn)?.getTime() ?? Infinity) >= Date.now()) throw new ServiceError('La reserva todavía está vigente.');

    const libroRef = docRef(COLLECTIONS.LIBROS, reserva.libroId);
    const lectorRef = docRef(COLLECTIONS.LECTORES, reserva.lectorId);
    const [libroSnap, lectorSnap] = await Promise.all([tx.get(libroRef), tx.get(lectorRef)]);

    tx.update(reservaRef(codigo), { estado: 'no_recogida', liberadaEn: serverTimestamp(), liberadaPor: auth.currentUser?.uid ?? null });
    if (libroSnap.exists()) {
      const libro = libroSnap.data();
      const nuevoStock = Math.min((libro.stockDisponible ?? 0) + 1, libro.stockTotal ?? 0);
      tx.update(libroRef, { stockDisponible: nuevoStock, estado: estadoLibro(nuevoStock), ultimaReserva: codigo });
    }
    let bloqueado = false;
    if (lectorSnap.exists()) {
      const lector = lectorSnap.data();
      const pena = penalizacionNoRecogida(lector, toDate(reserva.expiraEn));
      const cambios = { ultimaNoRecogida: Timestamp.fromDate(pena.ultimaNoRecogida) };
      if (pena.bloqueoReservasHasta) {
        cambios.bloqueoReservasHasta = Timestamp.fromDate(pena.bloqueoReservasHasta);
        bloqueado = true;
      }
      tx.update(lectorRef, cambios);
    }
    return bloqueado;
  });
}

/**
 * Mostrador: el bibliotecario ingresa el código y la reserva se convierte en préstamo.
 * El ejemplar ya estaba apartado, así que el stock no se vuelve a descontar.
 */
export async function entregarReserva(codigoTexto, diasPrestamo = DIAS_PRESTAMO_DEFAULT) {
  const codigo = normalizarCodigo(codigoTexto);
  const dias = requireInt(diasPrestamo, 'Días de préstamo', 1);
  if (dias > 60) throw new ServiceError('El préstamo no puede superar los 60 días.', 'validation');

  const previa = await getDoc(reservaRef(codigo));
  if (!previa.exists()) throw new ServiceError(`No existe la reserva ${codigo}.`, 'not-found');
  const { lectorId, libroId } = previa.data();

  const historialSnap = await getDocs(query(colRef(COLLECTIONS.PRESTAMOS), where('lectorId', '==', lectorId)));
  const historial = historialSnap.docs.map((d) => d.data());

  const prestamoRef = doc(colRef(COLLECTIONS.PRESTAMOS));
  await runTransaction(db, async (tx) => {
    const lectorRef = docRef(COLLECTIONS.LECTORES, lectorId);
    const [reservaSnap, lectorSnap, libroSnap] = await Promise.all([
      tx.get(reservaRef(codigo)),
      tx.get(lectorRef),
      tx.get(docRef(COLLECTIONS.LIBROS, libroId)),
    ]);
    if (!reservaSnap.exists()) throw new ServiceError(`No existe la reserva ${codigo}.`, 'not-found');
    if (reservaSnap.data().estado !== 'pendiente') throw new ServiceError('Esta reserva ya fue entregada o cancelada.');
    if (!lectorSnap.exists()) throw new ServiceError('El lector de esta reserva ya no existe.', 'not-found');
    if (!libroSnap.exists()) throw new ServiceError('El libro de esta reserva ya no existe.', 'not-found');

    const lector = lectorSnap.data();
    if (lector.estadoCuenta !== 'activo') {
      throw new ServiceError(`${lector.nombreCompleto} tiene la cuenta sancionada: cancela la reserva para liberar el ejemplar.`);
    }
    if (!lector.dni) {
      throw new ServiceError(`Primero completa los datos de ${lector.nombreCompleto} (DNI): pídeselos y usa "Completar datos".`, 'validation');
    }
    const motivo = motivoNoPrestar({ historial, libroId, prestamosActivos: lector.prestamosActivos ?? 0 });
    if (motivo) throw new ServiceError(`${motivo} Cancela la reserva para liberar el ejemplar.`);

    tx.set(prestamoRef, {
      libroId,
      lectorId,
      fechaPrestamo: serverTimestamp(),
      fechaLimite: Timestamp.fromDate(addDays(new Date(), dias)),
      fechaDevolucion: null,
      renovaciones: 0,
      observaciones: `Entregado por reserva ${codigo}`,
      estado: 'activo',
      registradoPor: auth.currentUser?.uid ?? null,
      reservaCodigo: codigo,
    });
    tx.update(reservaRef(codigo), {
      estado: 'entregada',
      prestamoId: prestamoRef.id,
      entregadaPor: auth.currentUser?.uid ?? null,
      entregadaEn: serverTimestamp(),
    });
    tx.update(lectorRef, { prestamosActivos: (lector.prestamosActivos ?? 0) + 1 });
  });
  return prestamoRef.id;
}
