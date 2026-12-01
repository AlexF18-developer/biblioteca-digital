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
