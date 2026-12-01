import { DatabaseZap, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth, useLibraryData, useToast } from '../hooks/useAppContext';
import { ampliarDatosDemo, getErrorMessage } from '../services/firestoreService';
import { SEED_ENABLED } from '../utils/featureFlags';
import ConfirmDialog from './ConfirmDialog';

/**
 * Seeder de datos ampliados (solo admin, solo en desarrollo o con VITE_ENABLE_SEED=true).
 * Desaparece cuando ya se cargaron (existe el lector lec-007).
 */
export default function DemoDataButton() {
  const { isAdmin } = useAuth();
  const { libros, lectoresById } = useLibraryData();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!SEED_ENABLED || !isAdmin || libros.length === 0 || lectoresById.has('lec-007')) return null;

  const cargar = async () => {
    setBusy(true);
    try {
      const r = await ampliarDatosDemo();
      toast.success('Datos de ejemplo cargados', `${r.lectores} lectores, ${r.prestamos} préstamos y ${r.reservas} reservas.`);
      setConfirmOpen(false);
    } catch (error) {
      toast.error('No se pudieron cargar', getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="card flex flex-col gap-3 border-dashed p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium text-ink">Mejora los datos de ejemplo</p>
          <p className="text-xs text-ink-soft">Agrega 14 lectores, 5 meses de historial, préstamos por vencer y atrasados, y reservas con código.</p>
        </div>
        <button type="button" className="btn-accent shrink-0" onClick={() => setConfirmOpen(true)}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <DatabaseZap className="h-4 w-4" />} Cargar datos de ejemplo
        </button>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        tone="primary"
        busy={busy}
        title="Cargar datos de ejemplo"
        confirmLabel="Cargar"
        message="Se agregan lectores, préstamos y reservas de muestra. Lo que ya existe no se borra; solo se descuenta el stock de los libros que reciben préstamos o reservas nuevas. Se puede hacer una sola vez."
        onConfirm={cargar}
        onClose={() => setConfirmOpen(false)}
      />
    </>
  );
}
