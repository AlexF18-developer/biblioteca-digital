import { motion } from 'framer-motion';
import { Loader2, ShieldCheck, UserCog } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import { useAuth, useToast } from '../hooks/useAppContext';
import { ROLE_LABELS, ROLES } from '../services/authService';
import { cambiarRolUsuario, getErrorMessage, subscribeToUsuarios } from '../services/firestoreService';
import { formatDate, initials, normalizeText } from '../utils/format';

const ROLE_STYLES = {
  admin: 'bg-accent-soft text-accent-dark',
  bibliotecario: 'bg-moss-soft text-moss',
  lector: 'bg-paper-2 text-ink-soft',
};

const ROLE_HELP = {
  lector: 'Ve el catálogo y solo sus propios préstamos.',
  bibliotecario: 'Gestiona libros, categorías, lectores y préstamos.',
  admin: 'Todo lo anterior + asigna roles y borra historial.',
};

/** Administración de roles (solo admin). Las reglas de Firestore también lo exigen en el servidor. */
export default function Usuarios() {
  const { search } = useOutletContext();
  const { user } = useAuth();
  const toast = useToast();
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  useEffect(
    () =>
      subscribeToUsuarios(
        (items) => {
          setUsuarios(items);
          setLoading(false);
        },
        (error) => {
          toast.error('No se pudo cargar usuarios', getErrorMessage(error));
          setLoading(false);
        },
      ),
    [toast],
  );

  const filtrados = useMemo(() => {
    const term = normalizeText(search);
    return [...usuarios]
      .sort((a, b) => String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es'))
      .filter((u) => !term || normalizeText(`${u.nombre} ${u.correo} ${u.rol}`).includes(term));
  }, [usuarios, search]);

  const handleChange = async (usuario, rol) => {
    if (rol === usuario.rol) return;
    setSavingId(usuario.id);
    try {
      await cambiarRolUsuario(usuario.id, rol);
      toast.success('Rol actualizado', `${usuario.nombre} ahora es ${ROLE_LABELS[rol].toLowerCase()}.`);
    } catch (error) {
      toast.error('No se pudo cambiar el rol', getErrorMessage(error));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {Object.values(ROLES).map((rol) => (
          <div key={rol} className="card p-4">
            <span className={`badge ${ROLE_STYLES[rol]}`}>{ROLE_LABELS[rol]}</span>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">{ROLE_HELP[rol]}</p>
            <p className="mt-2 font-serif text-2xl font-semibold text-ink tabular-nums">
              {usuarios.filter((u) => u.rol === rol).length}
            </p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-ink-muted"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : filtrados.length === 0 ? (
        <EmptyState icon={UserCog} title="Sin usuarios" description="Los usuarios aparecen aquí cuando inician sesión por primera vez." />
      ) : (
        <div className="card overflow-hidden">
          <div className="hidden grid-cols-[2fr_1fr_1fr_180px] gap-4 border-b border-line bg-paper/60 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-ink-muted md:grid">
            <span>Usuario</span><span>Registro</span><span>Rol actual</span><span>Cambiar rol</span>
          </div>
          <ul>
            {filtrados.map((usuario, index) => {
              const esYo = usuario.id === user?.uid;
              return (
                <motion.li
                  key={usuario.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index * 0.03, 0.3) } }}
                  className="grid grid-cols-1 gap-3 border-b border-line/60 px-5 py-4 last:border-0 md:grid-cols-[2fr_1fr_1fr_180px] md:items-center md:gap-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper-2 text-sm font-semibold text-ink-soft">
                      {initials(usuario.nombre)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">
                        {usuario.nombre} {esYo && <span className="badge ml-1 bg-paper-2 text-ink-soft">Tú</span>}
                      </p>
                      <p className="truncate text-xs text-ink-muted">{usuario.correo || '—'}</p>
                    </div>
                  </div>
                  <p className="text-sm text-ink-soft">{formatDate(usuario.creadoEn)}</p>
                  <div>
                    <span className={`badge ${ROLE_STYLES[usuario.rol] ?? ROLE_STYLES.lector}`}>
                      {usuario.rol === ROLES.ADMIN && <ShieldCheck className="h-3 w-3" />}
                      {ROLE_LABELS[usuario.rol] ?? usuario.rol}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      className="input !py-2"
                      value={usuario.rol}
                      disabled={esYo || savingId === usuario.id}
                      title={esYo ? 'No puedes cambiar tu propio rol' : undefined}
                      onChange={(event) => handleChange(usuario, event.target.value)}
                      aria-label={`Rol de ${usuario.nombre}`}
                    >
                      {Object.values(ROLES).map((rol) => (
                        <option key={rol} value={rol}>{ROLE_LABELS[rol]}</option>
                      ))}
                    </select>
                    {savingId === usuario.id && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-ink-muted" />}
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
