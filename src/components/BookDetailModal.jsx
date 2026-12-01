import { getCategoriaColor } from '../utils/categoria';
import BookCover from './BookCover';
import Modal from './Modal';

/** Ficha del libro: portada, datos y descripción completa. `footer` recibe las acciones según el rol. */
export default function BookDetailModal({ open, libro, categoria, onClose, footer }) {
  if (!libro) return <Modal open={false} onClose={onClose} />;
  const color = getCategoriaColor(categoria);
  const disponible = (libro.stockDisponible ?? 0) > 0;

  return (
    <Modal open={open} onClose={onClose} title={libro.titulo} subtitle={libro.autor} size="lg" footer={footer}>
      <div className="grid gap-6 sm:grid-cols-[180px_1fr]">
        <div className="mx-auto aspect-[2/3] w-40 overflow-hidden rounded-xl bg-paper-2 shadow-[var(--shadow-soft)] sm:w-full">
          <BookCover libro={libro} color={color} />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {categoria && (
              <span className="badge bg-paper-2 text-ink-soft">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                {categoria.nombre}
              </span>
            )}
            <span className={`badge ${disponible ? 'bg-moss-soft text-moss' : 'bg-danger-soft text-danger'}`}>
              {disponible ? `${libro.stockDisponible} de ${libro.stockTotal} disponibles` : 'Agotado'}
            </span>
          </div>

          <h4 className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">De qué trata</h4>
          <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-ink">
            {libro.descripcion || 'Este libro aún no tiene descripción.'}
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-ink-muted">Editorial</dt>
              <dd className="text-ink">{libro.editorial || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Año</dt>
              <dd className="text-ink tabular-nums">{libro.anioPublicacion || '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-ink-muted">ISBN</dt>
              <dd className="font-mono text-ink">{libro.isbn || '—'}</dd>
            </div>
          </dl>
        </div>
      </div>
    </Modal>
  );
}
