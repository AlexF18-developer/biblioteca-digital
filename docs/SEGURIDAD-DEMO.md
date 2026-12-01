# Controles de seguridad del ingreso: guía de demostración

Todos son gratuitos (no requieren plan Blaze). Ejecuta `npm install`, `npm test` y `npm run dev`.

| # | Control | Mejora del informe | Cómo mostrarlo | Dónde está |
|---|---------|--------------------|----------------|------------|
| 1 | Política de contraseñas (12+ caracteres, mayúscula, minúscula, número, no común, sin correo/nombre) con checklist en vivo | M-08 / H-08 | Login › Correo › "Crea una cuenta"; escribe `123456` y luego una robusta | `src/utils/passwordPolicy.js`, `Login.jsx` |
| 2 | Verificación de correo obligatoria para cuentas con contraseña | Refuerza H-02 | Registra una cuenta: aparece "Verifica tu correo" hasta abrir el enlace | `VerifyEmailGate.jsx`, `ProtectedRoute.jsx` |
| 3 | Bloqueo temporal tras 5 intentos fallidos (5 min, con cuenta regresiva) | Refuerza R03 | Falla 5 veces el inicio de sesión con el mismo correo | `src/utils/loginGuard.js`, `authService.js` |
| 4 | Cierre de sesión por inactividad (15 min; `VITE_IDLE_MINUTES=1` para demostrarlo) y sesión solo por pestaña | Refuerza R03 | Crea `.env` con `VITE_IDLE_MINUTES=1`, inicia sesión y espera 1 minuto | `useIdleLogout.js`, `authService.js` |
| 5 | Trazabilidad: `registradoPor` y `devueltoPor` (uid) en préstamos | M-06 / H-06 | Registra un préstamo y mira el documento en Firestore | `firestoreService.js` |
| 6 | Solo URLs https en portadas e íconos | R12 | Intenta guardar un libro con `http://...` | `validators.js`, `BookModal.jsx` |
| 7 | Seed oculto fuera de desarrollo, solo para admin y solo con la base vacía | M-09 / H-09 | `npm run build` + `npm run preview`: el botón no aparece | `featureFlags.js`, `SeedButton.jsx`, `firestoreService.js` |
| 8 | **Control de acceso por rol en el servidor** (lector / bibliotecario / admin) | M-01 / H-01 | Ver "Demostrar las reglas por rol" abajo | `firestore.rules`, `Usuarios.jsx` |
| 9 | Verificación de correo exigida **también por las reglas** (`email_verified`), no solo por la pantalla | Refuerza H-02 | Rules Playground con `email_verified: false` → denegado | `firestore.rules` (`verified()`) |
| 10 | Datos personales (DNI, teléfono, dirección) visibles solo para el personal; cada lector ve solo su ficha | Ley 29733 | Inicia sesión como lector: no aparece "Lectores" y las reglas niegan la lectura | `firestore.rules`, `LibraryDataProvider.jsx` |
| 11 | Nadie puede autoasignarse un rol ni cambiar el suyo; los cambios de rol registran quién y cuándo | M-06 | Pantalla Usuarios: tu propio selector está bloqueado; mira `rolActualizadoPor` en Firestore | `firestore.rules`, `firestoreService.js` |
| 12 | ISBN y DNI únicos de forma atómica (índice `unicos/`) | Integridad | Intenta registrar un libro con un ISBN existente | `firestoreService.js` |
| 13 | Reservas: el lector solo aparta stock junto con SU reserva y no puede marcarla como entregada | Integridad / M-01 | Rules Playground: `update` en `/libros/<id>` como lector cambiando solo `stockDisponible` → **Denegado** | `firestore.rules` (`cambioPorReserva`) |
| 14 | Antiabuso de reservas: liberación automática, bloqueo de 7 días por 2 no recogidas en 30 días y máx. 3 cancelaciones en 24 h | Disponibilidad / abuso | En Firestore pon `bloqueoReservasHasta` a una fecha futura en un lector e intenta reservar → bloqueado en la app y en el servidor | `firestore.rules` (`puedeReservar`), `reservaRules.js` |

## Demostrar las reglas por rol

La interfaz oculta opciones, pero lo que realmente protege los datos son las reglas. Para probarlo frente al jurado:

1. **En la app**: crea una cuenta nueva (queda como `lector`). No verás Lectores, Categorías ni Usuarios; si escribes `/lectores` en la URL, te devuelve al catálogo. En "Mis préstamos" solo aparecen los tuyos.
2. **En el servidor** (Firebase Console › Firestore › Reglas › **Rules Playground**):
   - Tipo `get`, ruta `/lectores/lec-001`, *Authenticated* con el UID de una cuenta lector → **Denegado**.
   - La misma ruta con el UID de tu cuenta admin → **Permitido**.
   - Tipo `update`, ruta `/usuarios/<uid del lector>`, autenticado como ese lector, datos `{"rol": "admin"}` → **Denegado** (no puede autoascenderse).
   - Tipo `get`, ruta `/libros/lib-clean-code`, proveedor `password` y en el token `"email_verified": false` → **Denegado**.
3. **Cambio de rol en vivo**: con dos navegadores abiertos (admin y lector), sube al lector a bibliotecario desde Usuarios. Su menú cambia al instante, sin recargar.

## Pruebas automáticas

`npm test` ejecuta las pruebas de política de contraseñas, bloqueo por intentos y **reglas de préstamo** (atrasos, máximo de préstamos, renovaciones) con el ejecutor nativo de Node, sin dependencias nuevas.

## Límites

- El bloqueo por intentos y el cierre por inactividad son controles de interfaz (se evaden limpiando el almacenamiento del navegador). La defensa del lado servidor es el límite de Firebase (`auth/too-many-requests`) y las reglas de Firestore.
- Las reglas se verifican a mano con el Rules Playground (pasos de arriba); no hay pruebas automáticas con el emulador (requiere Java y `@firebase/rules-unit-testing`).
- El primer admin se asigna a mano en la consola (por diseño: nadie puede autoasignarse privilegios).
- El segundo factor (MFA) no se incluyó porque en Firebase requiere facturación.
