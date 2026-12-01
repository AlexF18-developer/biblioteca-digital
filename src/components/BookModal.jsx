import { Loader2, Save, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { useLibraryData, useToast } from '../hooks/useAppContext';
import { actualizarLibro, crearLibro, getErrorMessage } from '../services/firestoreService';
import { getCategoriaColor } from '../utils/categoria';
import { buildOpenLibraryCoverUrl } from '../utils/covers';
import { isHttpsUrl, isValidIsbn13, onlyDigits } from '../utils/validators';
import BookCover from './BookCover';
import Modal from './Modal';

const CURRENT_YEAR = new Date().getFullYear();

const EMPTY_FORM = {
  titulo: '',
  autor: '',
  isbn: '',
  categoriaId: '',
  editorial: '',
  anioPublicacion: '',
  stockTotal: 1,
  portadaUrl: '',
  descripcion: '',
};

const MAX_DESCRIPCION = 1500;

function validate(form) {
  const errors = {};
  if (form.titulo.trim().length < 2) errors.titulo = 'Ingresa el título.';
  if (form.autor.trim().length < 2) errors.autor = 'Ingresa el autor.';
  if (!isValidIsbn13(form.isbn)) errors.isbn = 'ISBN-13 inválido (13 dígitos con dígito de control correcto).';
  if (!form.categoriaId) errors.categoriaId = 'Selecciona una categoría.';
  if (form.editorial.trim().length < 2) errors.editorial = 'Ingresa la editorial.';
  const year = Number(form.anioPublicacion);
  if (!Number.isInteger(year) || year < 1450 || year > CURRENT_YEAR) errors.anioPublicacion = `Año entre 1450 y ${CURRENT_YEAR}.`;
  const stock = Number(form.stockTotal);
  if (!Number.isInteger(stock) || stock < 1 || stock > 999) errors.stockTotal = 'Entero entre 1 y 999.';
  if (form.portadaUrl.trim() && !isHttpsUrl(form.portadaUrl.trim())) errors.portadaUrl = 'La URL debe empezar con https://';
  if ((form.descripcion ?? '').trim().length > MAX_DESCRIPCION) errors.descripcion = `Máximo ${MAX_DESCRIPCION} caracteres.`;
  return errors;
}

function Field({ label, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

function BookForm({ libro, onClose, saving, setSaving }) {
  const { categorias, categoriasById } = useLibraryData();
  const toast = useToast();
  const isEdit = Boolean(libro?.id);
  const [form, setForm] = useState(() => (libro ? { ...EMPTY_FORM, ...libro } : { ...EMPTY_FORM, categoriaId: categorias.find((c) => c.activo)?.id ?? '' }));
  const [errors, setErrors] = useState({});
  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const customUrl = form.portadaUrl.trim();
  const usesOpenLibrary = !customUrl || customUrl.startsWith('https://covers.openlibrary.org/b/isbn/');
  const previewUrl = usesOpenLibrary ? (onlyDigits(form.isbn).length === 13 ? buildOpenLibraryCoverUrl(form.isbn) : '') : customUrl;
  const prestados = isEdit ? (libro.stockTotal ?? 0) - (libro.stockDisponible ?? 0) : 0;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const validationErrors = validate(form);
    if (Number(form.stockTotal) < prestados) validationErrors.stockTotal = `Mínimo ${prestados} (ejemplares prestados).`;
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    try {
      if (isEdit) {
        await actualizarLibro(libro.id, form);
        toast.success('Libro actualizado', `"${form.titulo.trim()}" se guardó correctamente.`);
      } else {
        await crearLibro(form);
        toast.success('Libro registrado', `"${form.titulo.trim()}" ya forma parte del catálogo.`);
      }
      onClose();
    } catch (error) {
      toast.error('No se pudo guardar el libro', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id="book-form" onSubmit={handleSubmit} noValidate className="grid gap-6 sm:grid-cols-[160px_1fr]">
      <div className="mx-auto w-36 sm:mx-0 sm:w-full">
        <div className="aspect-[2/3] overflow-hidden rounded-xl border border-line shadow-[var(--shadow-soft)]">
          <BookCover
            key={previewUrl}
            libro={{ titulo: form.titulo || 'Nuevo libro', autor: form.autor, portadaUrl: previewUrl }}
            color={form.categoriaId ? getCategoriaColor(categoriasById.get(form.categoriaId)) : undefined}
          />
        </div>
        <p className="mt-2 flex items-start gap-1 text-[11px] leading-snug text-ink-muted">
          <Wand2 className="mt-0.5 h-3 w-3 shrink-0" />
          Sin URL se usa la portada de Open Library por ISBN, con respaldo editorial automático.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Título" error={errors.titulo} className="sm:col-span-2">
          <input className="input" value={form.titulo} onChange={update('titulo')} placeholder="Clean Code" maxLength={200} />
        </Field>
        <Field label="Autor" error={errors.autor} className="sm:col-span-2">
          <input className="input" value={form.autor} onChange={update('autor')} placeholder="Robert C. Martin" maxLength={200} />
        </Field>
        <Field label="ISBN-13" error={errors.isbn}>
          <input className="input" value={form.isbn} onChange={update('isbn')} placeholder="978-0132350884" inputMode="numeric" maxLength={17} />
        </Field>
        <Field label="Categoría" error={errors.categoriaId}>
          <select className="input" value={form.categoriaId} onChange={update('categoriaId')}>
            <option value="">Selecciona…</option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {categoria.nombre}{categoria.activo ? '' : ' (oculta)'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Editorial" error={errors.editorial}>
          <input className="input" value={form.editorial} onChange={update('editorial')} placeholder="Prentice Hall" maxLength={120} />
        </Field>
        <Field label="Año de publicación" error={errors.anioPublicacion}>
          <input className="input" type="number" value={form.anioPublicacion} onChange={update('anioPublicacion')} placeholder="2008" min={1450} max={CURRENT_YEAR} />
        </Field>
        <Field label="Stock total" error={errors.stockTotal}>
          <input className="input" type="number" value={form.stockTotal} onChange={update('stockTotal')} min={Math.max(1, prestados)} max={999} />
        </Field>
        <div className="flex items-end">
          {isEdit && (
            <p className="rounded-xl bg-paper-2 px-3 py-2.5 text-xs text-ink-soft">
              {prestados} prestado(s) o reservado(s) · {libro.stockDisponible} disponible(s)
            </p>
          )}
        </div>
        <Field label="URL de portada (opcional)" error={errors.portadaUrl} className="sm:col-span-2">
          <input className="input" value={form.portadaUrl} onChange={update('portadaUrl')} placeholder="https://…" />
        </Field>
        <Field label="Descripción (opcional)" error={errors.descripcion} className="sm:col-span-2">
          <textarea
            className="input min-h-24 resize-y"
            value={form.descripcion ?? ''}
            onChange={update('descripcion')}
            placeholder="¿De qué trata el libro? Un resumen breve ayuda a los lectores a decidir."
            maxLength={MAX_DESCRIPCION}
            rows={4}
          />
          <span className="mt-1 block text-right text-xs text-ink-muted tabular-nums">{(form.descripcion ?? '').length}/{MAX_DESCRIPCION}</span>
        </Field>
      </div>
    </form>
  );
}

export default function BookModal({ open, libro, onClose }) {
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(libro?.id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={saving}
      size="lg"
      title={isEdit ? 'Editar libro' : 'Nuevo libro'}
      subtitle={isEdit ? libro.titulo : 'Registra una obra en el catálogo'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="submit" form="book-form" className="btn-accent" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Guardar cambios' : 'Registrar libro'}
          </button>
        </>
      }
    >
      <BookForm key={libro?.id ?? 'nuevo'} libro={libro} onClose={onClose} saving={saving} setSaving={setSaving} />
    </Modal>
  );
}
