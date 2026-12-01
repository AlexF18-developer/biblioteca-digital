import { Loader2, Save } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../hooks/useAppContext';
import { actualizarCategoria, crearCategoria, getErrorMessage } from '../services/firestoreService';
import { isHexColor, isHttpsUrl } from '../utils/validators';
import Modal from './Modal';

const PRESET_COLORS = ['#4F46E5', '#C2410C', '#A16207', '#0F766E', '#BE185D', '#6D28D9', '#3F6B4F', '#1F1B16'];
const EMPTY = { nombre: '', descripcion: '', iconoUrl: '#B5532F', activo: true };

function CategoriaForm({ categoria, onClose, saving, setSaving }) {
  const toast = useToast();
  const isEdit = Boolean(categoria?.id);
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(categoria ?? {}) }));
  const [errors, setErrors] = useState({});

  const set = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const validationErrors = {};
    if (form.nombre.trim().length < 2) validationErrors.nombre = 'Ingresa un nombre.';
    if (!isHexColor(form.iconoUrl) && !isHttpsUrl(form.iconoUrl)) validationErrors.iconoUrl = 'Usa un color hex (#4F46E5) o una URL https de ícono.';
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    try {
      if (isEdit) await actualizarCategoria(categoria.id, form);
      else await crearCategoria(form);
      toast.success(isEdit ? 'Categoría actualizada' : 'Categoría creada', form.nombre.trim());
      onClose();
    } catch (error) {
      toast.error('No se pudo guardar la categoría', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id="categoria-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <label className="block">
        <span className="label">Nombre</span>
        <input className="input" value={form.nombre} onChange={(e) => set('nombre', e.target.value)} placeholder="Tecnología" maxLength={60} />
        {errors.nombre && <span className="field-error">{errors.nombre}</span>}
      </label>
      <label className="block">
        <span className="label">Descripción</span>
        <textarea className="input min-h-20 resize-y" value={form.descripcion} onChange={(e) => set('descripcion', e.target.value)} placeholder="Descripción breve" maxLength={240} />
      </label>
      <div>
        <span className="label">Color de etiqueta o URL de ícono</span>
        <div className="mb-2 flex flex-wrap gap-2">
          {PRESET_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => set('iconoUrl', color)}
              className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-card transition ${form.iconoUrl.toLowerCase() === color.toLowerCase() ? 'ring-2 ring-ink' : 'hover:scale-110'}`}
              style={{ backgroundColor: color }}
              aria-label={`Usar color ${color}`}
            />
          ))}
          <input
            type="color"
            value={isHexColor(form.iconoUrl) && form.iconoUrl.length === 7 ? form.iconoUrl : '#b5532f'}
            onChange={(e) => set('iconoUrl', e.target.value.toUpperCase())}
            className="h-8 w-8 cursor-pointer rounded-full border border-line bg-transparent"
            aria-label="Color personalizado"
          />
        </div>
        <input className="input" value={form.iconoUrl} onChange={(e) => set('iconoUrl', e.target.value.trim())} placeholder="#4F46E5 o https://…" />
        {errors.iconoUrl && <span className="field-error">{errors.iconoUrl}</span>}
      </div>
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line px-4 py-3">
        <span>
          <span className="block text-sm font-medium text-ink">Mostrar en filtros</span>
          <span className="block text-xs text-ink-muted">Si se desactiva, la categoría se oculta del catálogo.</span>
        </span>
        <input type="checkbox" checked={form.activo} onChange={(e) => set('activo', e.target.checked)} className="h-5 w-5 accent-accent" />
      </label>
    </form>
  );
}

export default function CategoriaModal({ open, categoria, onClose }) {
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(categoria?.id);
  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={saving}
      size="sm"
      title={isEdit ? 'Editar categoría' : 'Nueva categoría'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="submit" form="categoria-form" className="btn-accent" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar
          </button>
        </>
      }
    >
      <CategoriaForm key={categoria?.id ?? 'nueva'} categoria={categoria} onClose={onClose} saving={saving} setSaving={setSaving} />
    </Modal>
  );
}
