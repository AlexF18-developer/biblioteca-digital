/** El seed sobrescribe documentos de muestra: solo en desarrollo, o en producción si VITE_ENABLE_SEED=true. */
/**
 * GitHub, Microsoft y Apple requieren crear una app OAuth en cada proveedor y habilitarlos en
 * Firebase Console › Authentication. Ocultos por defecto; actívalos con VITE_EXTRA_PROVIDERS=true.
 */
export const EXTRA_PROVIDERS_ENABLED = import.meta.env?.VITE_EXTRA_PROVIDERS === 'true';

export const SEED_ENABLED = Boolean(import.meta.env?.DEV) || import.meta.env?.VITE_ENABLE_SEED === 'true';
