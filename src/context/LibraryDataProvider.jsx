import { where } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../hooks/useAppContext';
import { COLLECTIONS, estadoEfectivo, subscribeToCollection, subscribeToDocAsList } from '../services/firestoreService';
import { estadoReserva } from '../utils/reservaRules';
import { LibraryDataContext } from './contexts';

const KEYS = ['libros', 'lectores', 'prestamos', 'categorias', 'reservas'];
const EMPTY_DATA = { libros: [], lectores: [], prestamos: [], categorias: [], reservas: [] };

const byField = (field) => (a, b) => String(a[field] ?? '').localeCompare(String(b[field] ?? ''), 'es');

const indexById = (items) => new Map(items.map((item) => [item.id, item]));

/**
 * Suscripción en tiempo real, según el rol:
 * - personal (bibliotecario/admin): las colecciones completas.
 * - lector: catálogo y categorías + SOLO su ficha, sus préstamos y sus reservas (las reglas no le dejan ver más).
 */
export default function LibraryDataProvider({ children }) {
  const { user, isStaff } = useAuth();
  const uid = user?.uid;
  const [data, setData] = useState(EMPTY_DATA);
  const [loaded, setLoaded] = useState({});
  const [error, setError] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!uid) return undefined;
    setData(EMPTY_DATA);
    setLoaded({});
    setError(null);

    const handlers = (key) => [
      (items) => {
        setData((current) => ({ ...current, [key]: items }));
        setLoaded((current) => ({ ...current, [key]: true }));
      },
      (snapshotError) => {
        console.error(`[firestore] Error en ${key}:`, snapshotError);
        setError(snapshotError);
        setLoaded((current) => ({ ...current, [key]: true }));
      },
    ];

    const unsubscribers = [
      subscribeToCollection(COLLECTIONS.LIBROS, ...handlers('libros')),
      subscribeToCollection(COLLECTIONS.CATEGORIAS, ...handlers('categorias')),
      isStaff
        ? subscribeToCollection(COLLECTIONS.LECTORES, ...handlers('lectores'))
        : subscribeToDocAsList(COLLECTIONS.LECTORES, uid, ...handlers('lectores')),
      isStaff
        ? subscribeToCollection(COLLECTIONS.PRESTAMOS, ...handlers('prestamos'))
        : subscribeToCollection(COLLECTIONS.PRESTAMOS, ...handlers('prestamos'), [where('lectorId', '==', uid)]),
      isStaff
        ? subscribeToCollection(COLLECTIONS.RESERVAS, ...handlers('reservas'))
        : subscribeToCollection(COLLECTIONS.RESERVAS, ...handlers('reservas'), [where('lectorId', '==', uid)]),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [uid, isStaff]);

  // Reloj de 1 minuto: un préstamo pasa a "atrasado" en pantalla aunque no cambie en Firestore.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(id);
  }, []);

  const value = useMemo(() => {
    const libros = [...data.libros].sort(byField('titulo'));
    const lectores = [...data.lectores].sort(byField('nombreCompleto'));
    const categorias = [...data.categorias].sort(byField('nombre'));
    const prestamos = data.prestamos
      .map((p) => ({ ...p, estado: estadoEfectivo(p, now), estadoGuardado: p.estado }))
      .sort((a, b) => (b.fechaPrestamo?.toMillis?.() ?? 0) - (a.fechaPrestamo?.toMillis?.() ?? 0));
    const reservas = data.reservas
      .map((r) => ({ ...r, estado: estadoReserva(r, now), estadoGuardado: r.estado }))
      .sort((a, b) => (b.creadaEn?.toMillis?.() ?? 0) - (a.creadaEn?.toMillis?.() ?? 0));
    return {
      libros,
      lectores,
      prestamos,
      categorias,
      reservas,
      librosById: indexById(libros),
      lectoresById: indexById(lectores),
      categoriasById: indexById(categorias),
      loading: KEYS.some((key) => !loaded[key]),
      error,
    };
  }, [data, loaded, error, now]);

  return <LibraryDataContext.Provider value={value}>{children}</LibraryDataContext.Provider>;
}
