import { motion } from 'framer-motion';
import { BookMarked, BookmarkCheck, BookmarkPlus, Pencil, Trash2 } from 'lucide-react';
import { getCategoriaColor } from '../utils/categoria';
import { fadeUpItem } from '../utils/motion';
import BookCover from './BookCover';

/**
 * `canManage`: el personal ve editar, eliminar y prestar. El lector ve "Reservar".
 * `reservaPendiente`: reserva activa del lector actual para este libro (si existe).
 */
export default function BookCard({ libro, categoria, onLend, onEdit, onDelete, onOpen, onReserve, reservaPendiente, canManage = false }) {
  const color = getCategoriaColor(categoria);
  const disponible = (libro.stockDisponible ?? 0) > 0;
  const ratio = libro.stockTotal > 0 ? (libro.stockDisponible / libro.stockTotal) * 100 : 0;

  return (
    <motion.article
      layout
      variants={fadeUpItem}
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line/70 bg-card shadow-[var(--shadow-soft)] transition-shadow duration-300 hover:shadow-[var(--shadow-lift)]"
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-paper-2">
        <motion.button
          type="button"
          onClick={() => onOpen?.(libro)}
          className="h-full w-full cursor-pointer"
          whileHover={{ scale: 1.05 }}
          transition={{ duration: 0.5 }}
          aria-label={`Ver detalle de ${libro.titulo}`}
        >
          <BookCover libro={libro} />
        </motion.button>

        <span
          className={`badge absolute bottom-3 left-3 shadow-sm backdrop-blur ${
            disponible ? 'bg-moss-soft/95 text-moss' : 'bg-danger-soft/95 text-danger'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${disponible ? 'bg-moss' : 'bg-danger'}`} />
          {disponible ? 'Disponible' : 'Agotado'}
        </span>

        {canManage && (
        <div className="absolute top-3 right-3 flex gap-1.5 opacity-100 transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100">
          <button type="button" onClick={() => onEdit(libro)} className="flex h-8 w-8 items-center justify-center rounded-full bg-card/95 text-ink shadow-sm hover:bg-card" aria-label={`Editar ${libro.titulo}`}>
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => onDelete(libro)} className="flex h-8 w-8 items-center justify-center rounded-full bg-card/95 text-danger shadow-sm hover:bg-card" aria-label={`Eliminar ${libro.titulo}`}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          {categoria && (
            <span className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
              {categoria.nombre}
            </span>
          )}
          <h3 className="line-clamp-2 text-lg leading-snug font-semibold text-ink">
            <button type="button" onClick={() => onOpen?.(libro)} className="text-left hover:text-accent-dark hover:underline">
              {libro.titulo}
            </button>
          </h3>
          <p className="mt-0.5 line-clamp-1 text-sm text-ink-soft">{libro.autor}</p>
          <p className="mt-1 text-xs text-ink-muted">{libro.editorial} · {libro.anioPublicacion}</p>
          {libro.descripcion && (
            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-ink-soft">
              {libro.descripcion}
            </p>
          )}
          <button type="button" onClick={() => onOpen?.(libro)} className="mt-1 text-xs font-medium text-accent hover:underline">
            Ver detalle
          </button>
        </div>

        <div className="mt-auto">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-ink-muted">Ejemplares</span>
            <span className="font-medium tabular-nums text-ink">{libro.stockDisponible} / {libro.stockTotal}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-paper-2">
            <motion.div
              className={`h-full rounded-full ${disponible ? 'bg-moss' : 'bg-danger'}`}
              initial={{ width: 0 }}
              animate={{ width: `${ratio}%` }}
              transition={{ duration: 0.8, ease: 'easeOut', delay: 0.2 }}
            />
          </div>
        </div>

        {canManage ? (
          <button type="button" onClick={() => onLend(libro)} disabled={!disponible} className="btn-primary w-full">
            <BookMarked className="h-4 w-4" />
            {disponible ? 'Prestar' : 'Sin stock'}
          </button>
        ) : reservaPendiente ? (
          <button type="button" onClick={() => onReserve(libro)} className="btn-ghost w-full" title="Ver tu código de reserva">
            <BookmarkCheck className="h-4 w-4 text-moss" />
            Reservado · <span className="font-mono">{reservaPendiente.codigo}</span>
          </button>
        ) : (
          <button type="button" onClick={() => onReserve(libro)} disabled={!disponible} className="btn-primary w-full">
            <BookmarkPlus className="h-4 w-4" />
            {disponible ? 'Reservar' : 'Sin ejemplares por ahora'}
          </button>
        )}
      </div>
    </motion.article>
  );
}
