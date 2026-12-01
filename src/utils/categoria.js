import { isHexColor } from './validators';

export const DEFAULT_CATEGORY_COLOR = '#8C8278';

/** iconoUrl puede ser un color hex o una URL de ícono; devuelve un color usable para la UI. */
export function getCategoriaColor(categoria) {
  const value = categoria?.iconoUrl ?? '';
  return isHexColor(value) ? value : DEFAULT_CATEGORY_COLOR;
}

export function getCategoriaIconUrl(categoria) {
  const value = categoria?.iconoUrl ?? '';
  return /^https?:\/\//i.test(value) ? value : null;
}
