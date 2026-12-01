/*
 * Datos de demostración ampliados ("seeder"): más lectores, 6 meses de historial de préstamos,
 * préstamos activos / por vencer / atrasados y reservas en todos sus estados.
 *
 * Es puro (devuelve Date, sin Firebase) y determinista (PRNG con semilla fija), así siempre genera
 * los mismos datos y se puede probar con `npm test`. firestoreService.ampliarDatosDemo lo escribe.
 *
 * Coherencia: los préstamos activos y reservas pendientes SOLO usan lectores nuevos y libros con
 * stock disponible, y se descuentan del stock. El historial (devueltos) no afecta stock ni contadores.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export const LECTORES_DEMO = [
  { id: 'lec-007', nombreCompleto: 'Camila Rojas Salazar', dni: '72811345', correo: 'camila.rojas@email.com', telefono: '987112233', direccion: 'Av. La Marina 2150, San Miguel', diasRegistro: 210, estadoCuenta: 'activo' },
  { id: 'lec-008', nombreCompleto: 'Sebastián Quispe Mamani', dni: '70456123', correo: 'sebastian.quispe@email.com', telefono: '976554410', direccion: 'Jr. Ica 455, Cercado de Lima', diasRegistro: 190, estadoCuenta: 'activo' },
  { id: 'lec-009', nombreCompleto: 'Lucía Fernández Chávez', dni: '74120987', correo: 'lucia.fernandez@email.com', telefono: '965887120', direccion: 'Calle Schell 310, Miraflores', diasRegistro: 175, estadoCuenta: 'activo' },
  { id: 'lec-010', nombreCompleto: 'Mateo Gutiérrez León', dni: '71598264', correo: 'mateo.gutierrez@email.com', telefono: '954221876', direccion: 'Av. Universitaria 1801, San Martín de Porres', diasRegistro: 160, estadoCuenta: 'activo' },
  { id: 'lec-011', nombreCompleto: 'Daniela Paredes Huerta', dni: '73654210', correo: 'daniela.paredes@email.com', telefono: '943778201', direccion: 'Av. Javier Prado Este 4200, Surco', diasRegistro: 150, estadoCuenta: 'activo' },
  { id: 'lec-012', nombreCompleto: 'Joaquín Villanueva Soto', dni: '70321458', correo: 'joaquin.villanueva@email.com', telefono: '932667104', direccion: 'Jr. Cusco 780, Breña', diasRegistro: 140, estadoCuenta: 'activo' },
  { id: 'lec-013', nombreCompleto: 'Valentina Castro Medina', dni: '75236981', correo: 'valentina.castro@email.com', telefono: '921554987', direccion: 'Av. Benavides 1650, Miraflores', diasRegistro: 120, estadoCuenta: 'activo' },
  { id: 'lec-014', nombreCompleto: 'Gabriel Ñahui Cárdenas', dni: '72098765', correo: 'gabriel.nahui@email.com', telefono: '910443321', direccion: 'Av. Túpac Amaru 3300, Comas', diasRegistro: 110, estadoCuenta: 'activo' },
  { id: 'lec-015', nombreCompleto: 'Renata Morales Aguilar', dni: '74789012', correo: 'renata.morales@email.com', telefono: '998332145', direccion: 'Calle Las Begonias 520, San Isidro', diasRegistro: 95, estadoCuenta: 'activo' },
  { id: 'lec-016', nombreCompleto: 'Nicolás Herrera Pinto', dni: '71876540', correo: 'nicolas.herrera@email.com', telefono: '987665432', direccion: 'Av. Petit Thouars 2900, Lince', diasRegistro: 80, estadoCuenta: 'sancionado' },
  { id: 'lec-017', nombreCompleto: 'Isabella Zúñiga Ramos', dni: '73012458', correo: 'isabella.zuniga@email.com', telefono: '976443218', direccion: 'Jr. Junín 1120, Magdalena del Mar', diasRegistro: 60, estadoCuenta: 'activo' },
  { id: 'lec-018', nombreCompleto: 'Thiago Espinoza Vargas', dni: '70985632', correo: 'thiago.espinoza@email.com', telefono: '965221097', direccion: 'Av. Primavera 890, Surco', diasRegistro: 45, estadoCuenta: 'activo' },
  { id: 'lec-019', nombreCompleto: 'Mariana Delgado Ríos', dni: '72563014', correo: 'mariana.delgado@email.com', telefono: '954110876', direccion: 'Av. Arenales 1500, Jesús María', diasRegistro: 30, estadoCuenta: 'activo' },
  { id: 'lec-020', nombreCompleto: 'Adrián Cáceres Luna', dni: '74302196', correo: 'adrian.caceres@email.com', telefono: '943009812', direccion: 'Calle Los Olivos 245, La Molina', diasRegistro: 12, estadoCuenta: 'activo' },
];

/** Libros más pedidos: aparecen más en el historial para que el "top" sea creíble. */
const POPULARES = [
  'lib-cien-anios', 'lib-atomic-habits', 'lib-1984', 'lib-sapiens', 'lib-harry-potter', 'lib-principito',
  'lib-clean-code', 'lib-alquimista', 'lib-hobbit', 'lib-thinking-fast', 'lib-orient-express', 'lib-ficciones',
];

/** Préstamos por mes en los 5 meses anteriores al actual (de más antiguo a más reciente): tendencia creciente. */
const HISTORIAL_POR_MES = [7, 9, 11, 12, 15];

const OBSERVACIONES = [
  'Devuelto en buen estado.', 'Devuelto en perfecto estado.', 'Devuelto con la tapa algo gastada.',
  'Devuelto con subrayado leve en lápiz.', 'Devuelto a tiempo.', '',
];

/** PRNG determinista (mulberry32). */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const atDay = (date, hour = 10) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0, 0);

/**
 * @param {{ now?: Date, libros: Array<{id:string, stockDisponible:number}>, lectoresExistentes?: Array<{id:string}> }} params
 * @returns {{ lectores, prestamos, reservas, descuentos: Map<string, number> }}
 *   `descuentos`: unidades a restar de stockDisponible por libro.
 */
export function buildDemoExtra({ now = new Date(), libros, lectoresExistentes = [] }) {
  const rand = prng(20261201);
  const stock = new Map(libros.map((l) => [l.id, l.stockDisponible ?? 0]));
  const descuentos = new Map();
  const existeLibro = (id) => stock.has(id);
  const tomarEjemplar = (libroId) => {
    if ((stock.get(libroId) ?? 0) <= 0) return false;
    stock.set(libroId, stock.get(libroId) - 1);
    descuentos.set(libroId, (descuentos.get(libroId) ?? 0) + 1);
    return true;
  };

  const lectores = LECTORES_DEMO.map(({ diasRegistro, ...lector }) => ({
    ...lector,
    fechaRegistro: new Date(now.getTime() - diasRegistro * DAY_MS),
    prestamosActivos: 0,
  }));
  const todosLosLectores = [...lectoresExistentes.map((l) => l.id), ...lectores.map((l) => l.id)];
  const catalogo = libros.map((l) => l.id);
  const populares = POPULARES.filter(existeLibro);

  /* ---------- Historial: préstamos devueltos de los últimos 5 meses ---------- */
  const prestamos = [];
  let n = 1;
  HISTORIAL_POR_MES.forEach((cantidad, index) => {
    const mesesAtras = HISTORIAL_POR_MES.length - index;
    const inicioMes = new Date(now.getFullYear(), now.getMonth() - mesesAtras, 1);
    const diasMes = new Date(inicioMes.getFullYear(), inicioMes.getMonth() + 1, 0).getDate();
    for (let i = 0; i < cantidad; i += 1) {
      const libroId = populares.length > 0 && rand() < 0.6 ? pick(rand, populares) : pick(rand, catalogo);
      const fechaPrestamo = atDay(new Date(inicioMes.getFullYear(), inicioMes.getMonth(), 1 + Math.floor(rand() * diasMes)), 9 + Math.floor(rand() * 9));
      const fechaLimite = new Date(fechaPrestamo.getTime() + 14 * DAY_MS);
      const tarde = rand() < 0.2;
      const diasHastaDevolucion = tarde ? 15 + Math.floor(rand() * 6) : 4 + Math.floor(rand() * 10);
      // Nunca en el futuro ni antes del préstamo.
      const fechaDevolucion = new Date(Math.max(
        fechaPrestamo.getTime() + 60 * 60 * 1000,
        Math.min(fechaPrestamo.getTime() + diasHastaDevolucion * DAY_MS, now.getTime() - 60 * 60 * 1000),
      ));
      prestamos.push({
        id: `demo-h${String(n).padStart(3, '0')}`,
        libroId,
        lectorId: pick(rand, todosLosLectores),
        fechaPrestamo,
        fechaLimite,
        fechaDevolucion,
        renovaciones: tarde ? 0 : Math.floor(rand() * 1.4),
        observaciones: tarde ? 'Devuelto con atraso.' : pick(rand, OBSERVACIONES),
        estado: 'devuelto',
      });
      n += 1;
    }
  });

  /* ---------- Préstamos abiertos (solo lectores nuevos y con stock) ---------- */
  // [lector, libro, días desde el préstamo, días de plazo, renovaciones, observación]
  const ABIERTOS = [
    ['lec-007', 'lib-1984', 12, 14, 0, 'Vence en 2 días.'],
    ['lec-008', 'lib-hobbit', 13, 14, 0, 'Vence mañana.'],
    ['lec-009', 'lib-sapiens', 3, 14, 0, ''],
    ['lec-010', 'lib-thinking-fast', 20, 14, 0, 'No respondió al recordatorio.'],
    ['lec-011', 'lib-harry-potter', 18, 14, 0, ''],
    ['lec-012', 'lib-clean-architecture', 6, 14, 1, 'Renovado una vez.'],
    ['lec-013', 'lib-alquimista', 1, 14, 0, ''],
    ['lec-014', 'lib-cosmos', 9, 14, 0, ''],
    ['lec-015', 'lib-orient-express', 0, 7, 0, 'Préstamo corto de 7 días.'],
    ['lec-017', 'lib-ficciones', 4, 14, 0, ''],
    ['lec-018', 'lib-steve-jobs', 11, 14, 0, ''],
    ['lec-007', 'lib-matilda', 2, 14, 0, 'Para su hija.'],
  ];
  let a = 1;
  for (const [lectorId, libroId, desde, plazo, renovaciones, observaciones] of ABIERTOS) {
    if (!existeLibro(libroId) || !tomarEjemplar(libroId)) continue;
    const fechaPrestamo = atDay(new Date(now.getTime() - desde * DAY_MS), 11);
    prestamos.push({
      id: `demo-a${String(a).padStart(3, '0')}`,
      libroId,
      lectorId,
      fechaPrestamo,
      fechaLimite: new Date(fechaPrestamo.getTime() + (plazo + renovaciones * 7) * DAY_MS),
      fechaDevolucion: null,
      renovaciones,
      observaciones,
      estado: 'activo', // si la fecha límite ya pasó, la app lo muestra como "atrasado"
    });
    lectores.find((l) => l.id === lectorId).prestamosActivos += 1;
    a += 1;
  }

  /* ---------- Reservas en todos sus estados ---------- */
  // [código, lector, libro, estado, horas desde la reserva]
  const RESERVAS = [
    ['BP-4K7MQ2', 'lec-019', 'lib-atomic-habits', 'pendiente', 3],
    ['BP-9TZ3HX', 'lec-020', 'lib-principito', 'pendiente', 30],
    ['BP-R6WD8N', 'lec-013', 'lib-cien-anios', 'pendiente', 60], // venció: el personal la libera o la entrega
    ['BP-7HQ2VA', 'lec-009', 'lib-1984', 'entregada', 120],
    ['BP-C3NE5Y', 'lec-011', 'lib-hobbit', 'cancelada', 96],
  ];
  const reservas = [];
  for (const [codigo, lectorId, libroId, estado, horas] of RESERVAS) {
    if (!existeLibro(libroId)) continue;
    if (estado === 'pendiente' && !tomarEjemplar(libroId)) continue;
    const creadaEn = new Date(now.getTime() - horas * 60 * 60 * 1000);
    reservas.push({
      codigo,
      libroId,
      lectorId,
      estado,
      creadaEn,
      expiraEn: new Date(creadaEn.getTime() + 48 * 60 * 60 * 1000),
      ...(estado === 'entregada' && { entregadaEn: new Date(creadaEn.getTime() + 20 * 60 * 60 * 1000) }),
      ...(estado === 'cancelada' && { canceladaEn: new Date(creadaEn.getTime() + 5 * 60 * 60 * 1000) }),
    });
  }

  return { lectores, prestamos, reservas, descuentos };
}
