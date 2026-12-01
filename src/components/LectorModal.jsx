import { Loader2, Save } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../hooks/useAppContext';
import { actualizarLector, crearLector, getErrorMessage } from '../services/firestoreService';
import { isValidDni, isValidEmail, isValidLocalPhone } from '../utils/validators';
import Modal from './Modal';

const EMPTY = { nombreCompleto: '', dni: '', correo: '', telefono: '', direccion: '', estadoCuenta: 'activo' };

function validate(form) {
  const errors = {};
  if (form.nombreCompleto.trim().length < 3) errors.nombreCompleto = 'Ingresa nombres y apellidos.';
  if (!isValidDni(form.dni)) errors.dni = 'El DNI debe tener 8 dígitos.';
  if (form.correo.trim() && !isValidEmail(form.correo)) errors.correo = 'Correo inválido.';
  const telefono = form.telefono.trim();
  if (telefono && !isValidLocalPhone(telefono) && !/^\+\d{8,15}$/.test(telefono)) errors.telefono = '9 dígitos o formato +51987654321.';
  return errors;
}

function LectorForm({ lector, onClose, saving, setSaving }) {
  const toast = useToast();
  const isEdit = Boolean(lector?.id);
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(lector ?? {}) }));
  const [errors, setErrors] = useState({});

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    try {
      if (isEdit) await actualizarLector(lector.id, form);
      else await crearLector(form);
      toast.success(isEdit ? 'Lector actualizado' : 'Lector registrado', form.nombreCompleto.trim());
      onClose();
    } catch (error) {
      toast.error('No se pudo guardar el lector', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const field = (name, label, props = {}, className = '') => (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      <input className="input" value={form[name]} onChange={update(name)} {...props} />
      {errors[name] && <span className="field-error">{errors[name]}</span>}
    </label>
  );

  return (
    <form id="lector-form" onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      {field('nombreCompleto', 'Nombre completo', { placeholder: 'Ana Torres', maxLength: 120 }, 'sm:col-span-2')}
      {field('dni', 'DNI', { placeholder: '71234567', inputMode: 'numeric', maxLength: 8 })}
      {field('telefono', 'Teléfono', { placeholder: '987654321', inputMode: 'tel', maxLength: 16 })}
      {field('correo', 'Correo electrónico', { type: 'email', placeholder: 'ana.torres@email.com', maxLength: 120 }, 'sm:col-span-2')}
      {field('direccion', 'Dirección', { placeholder: 'Av. Central 450', maxLength: 200 }, 'sm:col-span-2')}
      <label className="block">
        <span className="label">Estado de cuenta</span>
        <select className="input" value={form.estadoCuenta} onChange={update('estadoCuenta')}>
          <option value="activo">Activo</option>
          <option value="sancionado">Sancionado</option>
        </select>
      </label>
      {isEdit && (
        <div className="flex items-end">
          <p className="w-full rounded-xl bg-paper-2 px-3 py-2.5 text-xs text-ink-soft">
            Préstamos activos: <strong className="text-ink">{lector.prestamosActivos ?? 0}</strong> (se calcula automáticamente)
          </p>
        </div>
      )}
    </form>
  );
}

export default function LectorModal({ open, lector, onClose }) {
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(lector?.id);
  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={saving}
      title={isEdit ? 'Editar lector' : 'Nuevo lector'}
      subtitle={isEdit ? lector.nombreCompleto : 'Registra un socio de la biblioteca'}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="submit" form="lector-form" className="btn-accent" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Guardar cambios' : 'Registrar lector'}
          </button>
        </>
      }
    >
      <LectorForm key={lector?.id ?? 'nuevo'} lector={lector} onClose={onClose} saving={saving} setSaving={setSaving} />
    </Modal>
  );
}
