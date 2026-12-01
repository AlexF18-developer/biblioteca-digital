import { useEffect } from 'react';

export const IDLE_LOGOUT_FLAG = 'bp_idle_logout';
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];

/** Minutos de inactividad permitidos. Configurable con VITE_IDLE_MINUTES (útil para demostrarlo con 1). */
export function getIdleMinutes() {
  const configured = Number(import.meta.env?.VITE_IDLE_MINUTES);
  return Number.isFinite(configured) && configured > 0 ? configured : 15;
}

/** Cierra la sesión tras `minutes` sin actividad del usuario. */
export default function useIdleLogout({ enabled, onTimeout, minutes = getIdleMinutes() }) {
  useEffect(() => {
    if (!enabled) return undefined;
    let timer;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          sessionStorage.setItem(IDLE_LOGOUT_FLAG, '1');
        } catch {
          // sin sessionStorage: se cierra igual
        }
        onTimeout();
      }, minutes * 60 * 1000);
    };
    reset();
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, reset, { passive: true }));
    return () => {
      clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, reset));
    };
  }, [enabled, onTimeout, minutes]);
}
