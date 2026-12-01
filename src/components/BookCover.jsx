import { useMemo, useState } from 'react';
import { generateCoverDataUri } from '../utils/covers';

/**
 * Portada con respaldo garantizado: si la URL falla (404, red, imagen vacía)
 * se muestra una portada editorial generada en SVG.
 */
export default function BookCover({ libro, color, className = '' }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const fallback = useMemo(
    () => generateCoverDataUri({ titulo: libro?.titulo, autor: libro?.autor, color }),
    [libro?.titulo, libro?.autor, color],
  );

  const remoteUrl = libro?.portadaUrl;
  const src = remoteUrl && failedUrl !== remoteUrl ? remoteUrl : fallback;

  const handleLoad = (event) => {
    // Algunas fuentes devuelven un pixel transparente en lugar de 404.
    if (event.currentTarget.naturalWidth < 10 && src === remoteUrl) setFailedUrl(remoteUrl);
  };

  return (
    <img
      src={src}
      alt={`Portada de ${libro?.titulo ?? 'libro'}`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(remoteUrl)}
      onLoad={handleLoad}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
