import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import CategoriaModal from '../components/CategoriaModal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import SeedButton from '../components/SeedButton';
import { useLibraryData, useToast } from '../hooks/useAppContext';
import { actualizarCategoria, eliminarCategoria, getErrorMessage } from '../services/firestoreService';
import { getCategoriaColor, getCategoriaIconUrl } from '../utils/categoria';
import { normalizeText } from '../utils/format';
import { fadeUpItem, staggerContainer } from '../utils/motion';

export default function Categorias() {
  const { search } = useOutletContext();
  const { categorias, libros, loading } = useLibraryData();
  const toast = useToast();
  const [modal, setModal] = useState({ open: false, categoria: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filtradas = useMemo(() => {
    const term = normalizeText(search);
    return term ? categorias.filter((c) => normalizeText(`${c.nombre} ${c.descripcion}`).includes(term)) : categorias;
  }, [categorias, search]);

  const disponiblesPorCategoria = useMemo(
    () => libros.reduce((acc, l) => acc.set(l.categoriaId, (acc.get(l.categoriaId) ?? 0) + (l.stockDisponible ?? 0)), new Map()),
    [libros],
  );

  const toggleActivo = async (categoria) => {
    try {
      await actualizarCategoria(categoria.id, { ...categoria, activo: !categoria.activo });
      toast.info(categoria.activo ? 'Categoría oculta' : 'Categoría visible', categoria.nombre);
    } catch (error) {
      toast.error('No se pudo actualizar', getErrorMessage(error));
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await eliminarCategoria(toDelete.id);
      toast.success('Categoría eliminada', toDelete.nombre);
      setToDelete(null);
    } catch (error) {
      toast.error('No se pudo eliminar', getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="text-sm text-ink-soft">
          {categorias.filter((c) => c.activo).length} visibles de {categorias.length} categorías
        </p>
        <button type="button" className="btn-accent" onClick={() => setModal({ open: true, categoria: null })}>
          <Plus className="h-4 w-4" /> Nueva categoría
        </button>
      </div>

      {!loading && categorias.length === 0 ? (
        <EmptyState icon={Tags} title="Sin categorías" description="Crea la primera categoría o carga los datos de muestra.">
          <SeedButton variant="accent" />
        </EmptyState>
      ) : (
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtradas.map((categoria) => {
              const color = getCategoriaColor(categoria);
              const iconUrl = getCategoriaIconUrl(categoria);
              return (
                <motion.article
                  key={categoria.id}
                  layout
                  variants={fadeUpItem}
                  exit="exit"
                  whileHover={{ y: -4 }}
                  className={`card relative overflow-hidden p-5 ${categoria.activo ? '' : 'opacity-70'}`}
                >
                  <div className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: color }} />
                  <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full opacity-10" style={{ backgroundColor: color }} />
                  <div className="relative flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: color }}>
                      {iconUrl ? <img src={iconUrl} alt="" className="h-6 w-6 object-contain" /> : <Tags className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-xl font-semibold text-ink">{categoria.nombre}</h3>
                      <p className="mt-0.5 line-clamp-2 text-sm text-ink-soft">{categoria.descripcion || 'Sin descripción'}</p>
                    </div>
                  </div>
                  <div className="relative mt-5 flex items-end justify-between">
                    <Link to={`/catalogo?categoria=${categoria.id}`} className="group">
                      <span className="font-serif text-3xl font-semibold text-ink tabular-nums">{categoria.cantidadLibros ?? 0}</span>
                      <span className="ml-1.5 text-xs text-ink-muted group-hover:text-accent">títulos · {disponiblesPorCategoria.get(categoria.id) ?? 0} disp.</span>
                    </Link>
                    <div className="flex gap-1">
                      <button type="button" className="icon-btn" onClick={() => toggleActivo(categoria)} title={categoria.activo ? 'Ocultar de filtros' : 'Mostrar en filtros'} aria-label={categoria.activo ? 'Ocultar categoría' : 'Mostrar categoría'}>
                        {categoria.activo ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </button>
                      <button type="button" className="icon-btn" onClick={() => setModal({ open: true, categoria })} aria-label="Editar categoría">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" className="icon-btn text-danger" onClick={() => setToDelete(categoria)} aria-label="Eliminar categoría">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      <CategoriaModal open={modal.open} categoria={modal.categoria} onClose={() => setModal((s) => ({ ...s, open: false }))} />
      <ConfirmDialog
        open={Boolean(toDelete)}
        busy={deleting}
        title="Eliminar categoría"
        confirmLabel="Eliminar"
        message={`¿Eliminar "${toDelete?.nombre ?? ''}"? Solo es posible si no tiene libros asignados.`}
        onConfirm={handleDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
