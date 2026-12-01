# Cambios de la revisión (30-11-2026)

| # | Problema | Solución | Archivos |
|---|----------|----------|----------|
| 1 | Cualquier usuario autenticado podía leer y modificar todo (incluidos DNI, teléfonos y direcciones) | Roles `lector` / `bibliotecario` / `admin` en `usuarios/{uid}` y reglas de Firestore por rol | `firestore.rules`, `authService.js`, `AuthProvider.jsx` |
| 2 | La verificación de correo solo bloqueaba la pantalla | Las reglas exigen `email_verified` para cuentas con contraseña | `firestore.rules` |
| 3 | Todo usuario que entraba quedaba registrado como lector, incluido el personal | Solo el rol `lector` tiene ficha en `lectores`; al pasar a personal se retira | `authService.js`, `firestoreService.js` |
| 4 | Renovaciones ilimitadas | Máximo 2 renovaciones | `prestamoRules.js` |
| 5 | Sin límites al prestar | Máx. 3 préstamos activos, bloqueo si tiene vencidos, no repetir el mismo libro | `prestamoRules.js`, `firestoreService.js` |
| 6 | ISBN/DNI duplicables con registros simultáneos | Reserva atómica en `unicos/` dentro de la transacción | `firestoreService.js` |
| 7 | Cada navegador escribía los préstamos "atrasados" | El estado atrasado se calcula al mostrar | `LibraryDataProvider.jsx` |
| 8 | `.env` no estaba en `.gitignore` | Agregado | `.gitignore` |
| — | Seed podía sobrescribir datos reales | Solo admin y solo con el catálogo vacío | `firestoreService.js`, `SeedButton.jsx` |
| — | Botones de Play Games / Game Center que solo daban error | Retirados | `Login.jsx`, `authService.js` |

Nuevo: pantalla **Usuarios y roles** (solo admin), vista "Mis préstamos" para lectores y 7 pruebas de reglas de préstamo (`npm test` → 15 pruebas).

## Dashboard (01-12-2026)

Vista de inicio para bibliotecario y admin (`/dashboard`): ejemplares prestados y % de ocupación, préstamos activos y atrasados, lectores y sancionados, préstamos por mes (últimos 6), lista de préstamos atrasados o por vencer en 3 días, y top 5 de libros y lectores con más préstamos. Se actualiza en tiempo real. Cálculos en `src/utils/dashboardStats.js` con 4 pruebas (`npm test` → 19 pruebas).

## Descripciones y reservas con código (01-12-2026)

- **Descripción del libro**: campo opcional (máx. 1500 caracteres) en el formulario, resumen en la tarjeta y ficha de detalle al hacer clic en la portada o el título. Los 75 libros de muestra traen descripción; en bases ya cargadas, el botón **Completar descripciones** las agrega sin tocar las escritas a mano.
- **Reservas**: el lector pulsa **Reservar** y recibe un código único (`BP-XXXXXX`, sin caracteres ambiguos). El ejemplar queda apartado (−1 de stock) por 48 h. En **Reservas › Mostrador**, el bibliotecario ingresa el código y con **Entregar libro** la reserva se convierte en préstamo. El lector o el personal pueden cancelarla y el ejemplar vuelve al stock.
- Límites: máx. 2 reservas pendientes, sin reservar con préstamos vencidos, sin duplicar el mismo libro, cuenta activa.
- **Reglas de Firestore**: un lector solo puede mover el stock en −1/+1 en la misma operación en que crea o cancela SU reserva (`getAfter`), y nunca puede marcarla como entregada.
- `npm run deploy` ahora publica Hosting **y** `firestore.rules`. Pruebas: `npm test` → 25.

## Seeder de datos de ejemplo ampliados (01-12-2026)

`src/data/seedDemo.js` genera (de forma determinista, siempre igual) 14 lectores más (uno sancionado), ~54 préstamos devueltos repartidos en 5 meses con tendencia creciente, 12 préstamos abiertos (2 atrasados, 2 por vencer en 1–2 días) y 5 reservas (2 pendientes, 1 vencida, 1 entregada, 1 cancelada). Solo usa libros con stock y descuenta lo que presta o reserva, así que el stock y los contadores cuadran.

- Base vacía: **Cargar Datos Iniciales** ahora incluye estos datos.
- Base ya cargada: **Dashboard › Cargar datos de ejemplo** (solo admin, en desarrollo). Se ejecuta una sola vez.
- Códigos para probar el mostrador: `BP-4K7MQ2`, `BP-9TZ3HX` (pendientes) y `BP-R6WD8N` (vencida).
- 6 pruebas nuevas (`npm test` → 31).

## Antiabuso en reservas (01-12-2026)

1. **Liberación automática**: cuando una reserva pasa sus 48 h sin recogerse, cualquier sesión abierta del personal la marca como **No recogida** y el ejemplar vuelve al stock (`AutoLiberarReservas.jsx`). Sin servidor propio (plan Spark), es la forma de automatizarlo; la transacción evita que dos sesiones la liberen dos veces.
2. **Penalización**: 2 reservas no recogidas en 30 días → 7 días sin poder reservar (`bloqueoReservasHasta` en la ficha del lector). Un lector no puede cancelar una reserva ya vencida para esquivar la penalización.
3. **Límite de cancelaciones**: cancelar siempre está permitido (para no retener libros), pero tras 3 cancelaciones en 24 h no se puede reservar hasta que pase la ventana.

Las tres reglas se validan **también en `firestore.rules`** (`puedeReservar`, `contadorCancelacionValido`): el lector no puede saltarse el bloqueo ni reiniciar su contador desde la consola del navegador. Pruebas: `npm test` → 35.

## Ficha del lector controlada por el personal (01-12-2026)

- El lector **no edita** su ficha. Al registrarse con Gmail se crea con nombre y correo de su cuenta y **sin DNI**; las reglas exigen que el correo sea el real de su cuenta y solo permiten sincronizarlo mientras no tenga DNI.
- Cuando va a recoger un libro, la bibliotecaria completa sus datos (**Completar datos** en el mostrador o en Lectores › filtro **Datos incompletos**). Desde ese momento la ficha la maneja solo el personal.
- **DNI obligatorio para entregar** un libro (por reserva o préstamo directo): la identidad se verifica en persona. Reservar no lo exige.
