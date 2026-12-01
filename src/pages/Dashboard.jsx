import { motion } from 'framer-motion';
import { AlertTriangle, ArrowLeftRight, BarChart3, BookCopy, Clock, Users } from 'lucide-react';
import { Component, useMemo } from 'react';
import { Link } from 'react-router-dom';
import DemoDataButton from '../components/DemoDataButton';
import EmptyState from '../components/EmptyState';
import { useLibraryData } from '../hooks/useAppContext';
import { prestamosPorMes, requierenAtencion, resumen, topPorPrestamos } from '../utils/dashboardStats';
import { formatDate } from '../utils/format';

/* ------------------------------------------------------------------ */
/* Piezas visuales (sin librerías de gráficos: HTML + CSS)             */
/* ------------------------------------------------------------------ */

function Kpi({ icon: Icon, label, value, detail, tone = 'ink' }) {
  const tones = {
    ink: 'bg-paper-2 text-ink-soft',
    accent: 'bg-accent-soft text-accent-dark',
    danger: 'bg-danger-soft text-danger',
    moss: 'bg-moss-soft text-moss',
  };
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
        <p className="text-sm text-ink-soft">{label}</p>
      </div>
      <p className="mt-3 font-serif text-4xl font-semibold text-ink tabular-nums">{value}</p>
      {detail && <p className="mt-1 text-xs text-ink-muted">{detail}</p>}
    </div>
  );
}

/** Barras horizontales: una sola serie, valor rotulado al final de cada barra. */
function BarList({ title, subtitle, items, emptyText }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <section className="card p-5">
      <h3 className="font-serif text-lg font-semibold text-ink">{title}</h3>
      {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
      {items.length === 0 ? (
        <p className="mt-6 text-sm text-ink-muted">{emptyText}</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {items.map((item, index) => (
            <li key={item.id} className="group" title={`${item.label}: ${item.value} préstamo(s)`}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-ink">
                  <span className="mr-2 text-ink-muted tabular-nums">{index + 1}.</span>
                  {item.label}
                </span>
                <span className="shrink-0 font-medium text-ink tabular-nums">{item.value}</span>
              </div>
              <div className="h-2 w-full rounded-full bg-paper-2">
                <motion.div
                  className="h-2 rounded-full bg-accent transition-opacity group-hover:opacity-80"
                  initial={{ width: 0 }}
                  animate={{ width: `${(item.value / max) * 100}%` }}
                  transition={{ duration: 0.6, delay: index * 0.05 }}
                />
              </div>
              {item.sublabel && <p className="mt-0.5 truncate text-xs text-ink-muted">{item.sublabel}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Columnas por mes: una serie, línea base visible, valor sobre cada columna. */
function MonthColumns({ data }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  const total = data.reduce((acc, d) => acc + d.total, 0);
  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-semibold text-ink">Préstamos por mes</h3>
          <p className="text-xs text-ink-muted">Últimos {data.length} meses · {total} en total</p>
        </div>
      </div>
      <div className="mt-6 flex h-48 items-end gap-3 border-b border-line" role="img" aria-label={`Préstamos por mes: ${data.map((d) => `${d.label} ${d.total}`).join(', ')}`}>
        {data.map((d, index) => (
          <div key={d.key} className="group flex h-full flex-1 flex-col items-center justify-end" title={`${d.label}: ${d.total} préstamo(s)`}>
            <span className="mb-1 text-xs font-medium text-ink tabular-nums">{d.total}</span>
            <motion.div
              className="w-full max-w-12 rounded-t-[4px] bg-accent transition-opacity group-hover:opacity-80"
              initial={{ height: 0 }}
              animate={{ height: `${(d.total / max) * 85}%` }}
              transition={{ duration: 0.6, delay: index * 0.05 }}
              style={{ minHeight: d.total > 0 ? 4 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3">
        {data.map((d) => (
          <span key={d.key} className="flex-1 text-center text-xs text-ink-muted">{d.label}</span>
        ))}
      </div>
    </section>
  );
}

function EstadoBadge({ diasRestantes }) {
  if (diasRestantes !== null && diasRestantes < 0) {
    const dias = Math.abs(diasRestantes);
    return (
      <span className="badge bg-danger-soft text-danger">
        <AlertTriangle className="h-3 w-3" /> Atrasado · {dias} día{dias === 1 ? '' : 's'}
      </span>
    );
  }
  const texto = diasRestantes === 0 ? 'Vence hoy' : `Vence en ${diasRestantes} día${diasRestantes === 1 ? '' : 's'}`;
  return (
    <span className="badge bg-amber-soft text-amber">
      <Clock className="h-3 w-3" /> {texto}
    </span>
  );
}

/** Si algo falla al dibujar el dashboard, el resto de la app sigue funcionando. */
class DashboardBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('[dashboard]', error);
  }

  render() {
    if (this.state.failed) {
      return <EmptyState icon={BarChart3} title="No se pudo mostrar el dashboard" description="Recarga la página. El resto del sistema sigue funcionando." />;
    }
    return this.props.children;
  }
}

/* ------------------------------------------------------------------ */
/* Página                                                             */
/* ------------------------------------------------------------------ */

function DashboardContent() {
  const { libros, lectores, prestamos, reservas, librosById, lectoresById } = useLibraryData();
  const reservasAbiertas = reservas.filter((r) => r.estado === 'pendiente' || r.estado === 'vencida').length;

  const stats = useMemo(() => {
    const nombreLibro = (id) => librosById.get(id)?.titulo ?? 'Libro eliminado';
    const nombreLector = (id) => lectoresById.get(id)?.nombreCompleto ?? 'Lector eliminado';
    return {
      resumen: resumen({ libros, lectores, prestamos }),
      topLibros: topPorPrestamos(prestamos, 'libroId').map((t) => ({
        id: t.id, label: nombreLibro(t.id), sublabel: librosById.get(t.id)?.autor, value: t.total,
      })),
      topLectores: topPorPrestamos(prestamos, 'lectorId').map((t) => ({
        id: t.id, label: nombreLector(t.id), sublabel: lectoresById.get(t.id)?.correo, value: t.total,
      })),
      porMes: prestamosPorMes(prestamos),
      atencion: requierenAtencion(prestamos).map((p) => ({ ...p, libro: nombreLibro(p.libroId), lector: nombreLector(p.lectorId) })),
    };
  }, [libros, lectores, prestamos, librosById, lectoresById]);

  const r = stats.resumen;

  if (libros.length === 0) {
    return <EmptyState icon={BarChart3} title="Aún no hay datos" description="Registra libros y préstamos (o carga los datos de muestra) para ver los reportes." />;
  }

  return (
    <div className="space-y-6">
      <DemoDataButton />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={BookCopy} label="Ejemplares prestados" value={r.prestados} detail={`${r.ocupacion}% de ${r.ejemplares} ejemplares · ${r.titulos} títulos`} tone="accent" />
        <Kpi icon={ArrowLeftRight} label="Préstamos activos" value={r.activos} detail={`${reservasAbiertas} reserva(s) por entregar · ${r.devueltos} devueltos`} tone="moss" />
        <Kpi icon={AlertTriangle} label="Préstamos atrasados" value={r.atrasados} detail={r.atrasados > 0 ? 'Requieren seguimiento' : 'Todo al día'} tone={r.atrasados > 0 ? 'danger' : 'ink'} />
        <Kpi icon={Users} label="Lectores" value={r.lectores} detail={`${r.sancionados} sancionado(s) · ${r.agotados} título(s) agotado(s)`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <MonthColumns data={stats.porMes} />
        <section className="card p-5">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <h3 className="font-serif text-lg font-semibold text-ink">Requieren atención</h3>
              <p className="text-xs text-ink-muted">Atrasados y por vencer en los próximos 3 días</p>
            </div>
            <Link to="/prestamos" className="text-xs font-medium text-accent hover:underline">Ver préstamos</Link>
          </div>
          {stats.atencion.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">No hay préstamos atrasados ni por vencer.</p>
          ) : (
            <ul className="mt-4 max-h-60 divide-y divide-line/60 overflow-y-auto">
              {stats.atencion.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{p.libro}</p>
                    <p className="truncate text-xs text-ink-muted">{p.lector} · límite {formatDate(p.fechaLimite)}</p>
                  </div>
                  <EstadoBadge diasRestantes={p.diasRestantes} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BarList title="Libros más prestados" subtitle="Histórico de préstamos" items={stats.topLibros} emptyText="Todavía no hay préstamos." />
        <BarList title="Lectores más activos" subtitle="Histórico de préstamos" items={stats.topLectores} emptyText="Todavía no hay préstamos." />
      </div>
    </div>
  );
}

export default function Dashboard() {
  return (
    <DashboardBoundary>
      <DashboardContent />
    </DashboardBoundary>
  );
}
