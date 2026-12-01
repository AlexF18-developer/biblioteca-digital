import { Database, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth, useToast } from '../hooks/useAppContext';
import { getErrorMessage, seedDatabase } from '../services/firestoreService';
import { SEED_ENABLED } from '../utils/featureFlags';
import ConfirmDialog from './ConfirmDialog';

export default function SeedButton({ variant = 'ghost', className = '' }) {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSeed = async () => {
    setBusy(true);
    try {
      const result = await seedDatabase();
      toast.success(
        'Datos iniciales cargados',
        `${result.categorias} categorías, ${result.libros} libros, ${result.lectores} lectores, ${result.prestamos} préstamos y ${result.reservas} reservas.`,
      );
      setConfirmOpen(false);
    } catch (error) {
      toast.error('No se pudo cargar el seed', getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (!SEED_ENABLED || !isAdmin) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
        className={`${variant === 'accent' ? 'btn-accent' : 'btn-ghost'} ${className}`}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
        Cargar Datos Iniciales (Seed)
      </button>
      <ConfirmDialog
        open={confirmOpen}
        busy={busy}
        tone="primary"
        title="Cargar datos iniciales"
        confirmLabel="Cargar seed"
        message="Se crearán categorías, libros con portada y descripción, 20 lectores, 6 meses de préstamos y reservas de muestra. Solo funciona con el catálogo vacío, para no descuadrar datos reales."
        onConfirm={handleSeed}
        onClose={() => setConfirmOpen(false)}
      />
    </>
  );
}
