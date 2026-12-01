import { useCallback, useEffect, useMemo, useState } from 'react';
import useIdleLogout from '../hooks/useIdleLogout';
import {
  PROVIDER_IDS,
  ROLES,
  ensureUserProfile,
  isStaffRole,
  logout,
  reloadCurrentUser,
  requiresEmailVerification,
  subscribeToAuthChanges,
  subscribeToUserRole,
} from '../services/authService';
import { AuthContext } from './contexts';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState(null);
  const [rol, setRol] = useState(null);
  const [roleLoading, setRoleLoading] = useState(true);
  // reload() muta el mismo objeto de usuario; este contador fuerza el re-render.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
      setRol(null);
      setRoleLoading(Boolean(firebaseUser));
      setProfileError(null);
    });
    return unsubscribe;
  }, []);

  // El perfil solo se sincroniza cuando la cuenta ya puede pasar las reglas (correo verificado).
  // Se recalcula en cada render: tras reload() el contador `version` provoca un render nuevo.
  const canSync = Boolean(user) && !requiresEmailVerification(user);

  useEffect(() => {
    if (!user || !canSync) return undefined;
    let cancelled = false;
    let unsubscribeRole = null;

    (async () => {
      try {
        // Tras verificar el correo, el token aún dice email_verified=false: se fuerza uno nuevo.
        if (user.providerData.some((p) => p.providerId === PROVIDER_IDS.EMAIL)) await user.getIdToken(true);
        await ensureUserProfile(user);
        if (!cancelled) setProfileError(null);
      } catch (error) {
        console.error('[auth] No se pudo sincronizar el perfil:', error);
        if (!cancelled) setProfileError(error);
      }
      if (cancelled) return;
      unsubscribeRole = subscribeToUserRole(
        user.uid,
        (nuevoRol) => {
          setRol(nuevoRol);
          setRoleLoading(false);
        },
        (error) => {
          console.error('[auth] No se pudo leer el rol:', error);
          setProfileError(error);
          setRol(null);
          setRoleLoading(false);
        },
      );
    })();

    return () => {
      cancelled = true;
      unsubscribeRole?.();
    };
  }, [user, canSync]);

  const refreshUser = useCallback(async () => {
    await reloadCurrentUser();
    setVersion((v) => v + 1);
  }, []);

  useIdleLogout({ enabled: Boolean(user), onTimeout: logout });

  const value = useMemo(
    () => ({
      user,
      loading,
      profileError,
      logout,
      refreshUser,
      emailVerified: user?.emailVerified ?? false,
      rol,
      roleLoading,
      isStaff: isStaffRole(rol),
      isAdmin: rol === ROLES.ADMIN,
    }),
    // `version` cambia tras reload() para propagar emailVerified, que muta sobre el mismo objeto de usuario.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [user, loading, profileError, refreshUser, rol, roleLoading, version],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
