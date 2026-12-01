import { onlyDigits } from './validators';

const COVER_PALETTES = [
  ['#1F1B16', '#E8B79C'],
  ['#3F6B4F', '#F6F1E9'],
  ['#B5532F', '#FFF4EC'],
  ['#2E3A59', '#F2D7A6'],
  ['#6B3E5E', '#F7E3EE'],
  ['#0F5257', '#E3F1EF'],
  ['#8A5A22', '#FBEFD9'],
];

/** URL de portada real desde Open Library (devuelve 404 si no existe gracias a default=false). */
export function buildOpenLibraryCoverUrl(isbn, size = 'L') {
  const digits = onlyDigits(isbn);
  if (!digits) return '';
  return `https://covers.openlibrary.org/b/isbn/${digits}-${size}.jpg?default=false`;
}

function hashString(text) {
  let hash = 0;
  for (const char of String(text)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return Math.abs(hash);
}

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapWords(text, maxChars, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const trimmed = lines.slice(0, maxLines);
    trimmed[maxLines - 1] = `${trimmed[maxLines - 1].slice(0, maxChars - 1)}…`;
    return trimmed;
  }
  return lines;
}

/**
 * Genera una portada editorial en SVG (data URI) para que ningún libro quede sin portada
 * cuando la URL remota falla o no existe.
 */
export function generateCoverDataUri({ titulo = 'Sin título', autor = '', color } = {}) {
  const [background, foreground] = color
    ? [color, '#FFFDF9']
    : COVER_PALETTES[hashString(titulo) % COVER_PALETTES.length];

  const titleLines = wrapWords(titulo, 14, 4);
  const titleSvg = titleLines
    .map((line, index) => `<text x="36" y="${150 + index * 40}" font-family="Georgia,serif" font-size="32" font-weight="700" fill="${foreground}">${escapeXml(line)}</text>`)
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="400" height="600">
<rect width="400" height="600" fill="${background}"/>
<rect x="0" y="0" width="18" height="600" fill="#000" opacity="0.18"/>
<rect x="18" y="0" width="3" height="600" fill="#fff" opacity="0.12"/>
<circle cx="330" cy="500" r="150" fill="${foreground}" opacity="0.08"/>
<circle cx="360" cy="80" r="60" fill="${foreground}" opacity="0.06"/>
<line x1="36" y1="110" x2="120" y2="110" stroke="${foreground}" stroke-width="3" opacity="0.7"/>
${titleSvg}
<line x1="36" y1="520" x2="364" y2="520" stroke="${foreground}" stroke-width="1" opacity="0.35"/>
<text x="36" y="555" font-family="Helvetica,Arial,sans-serif" font-size="18" letter-spacing="2" fill="${foreground}" opacity="0.85">${escapeXml(String(autor).toUpperCase().slice(0, 30))}</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
