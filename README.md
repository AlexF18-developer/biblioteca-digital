# Books & Pages — Sistema de Biblioteca Digital

React 19 + Vite 8 + Tailwind CSS 4 + Firebase (Firestore + Authentication) + Framer Motion.

## Requisitos

- Node.js 20.19+ o 22.12+ (requisito de Vite 8)
- Proyecto Firebase `biblioteca-digital-alex` (ya configurado en `src/config/firebase.js`, con Firestore, reglas por rol y acceso con correo/contraseña y Google)

## Instalación y ejecución

```bash
# Si copiaste la carpeta desde otra máquina/SO, reinstala para obtener los binarios nativos correctos
rm -rf node_modules
npm install
npm run dev      # http://localhost:5173
npm run build    # build de producción en dist/
npm run lint     # oxlint
```

Dependencias añadidas: `firebase`, `lucide-react`, `framer-motion` y `react-router-dom` (rutas protegidas y navegación entre vistas).

## Configuración en Firebase Console

> En `biblioteca-digital-alex` los pasos 1, 2, 3 y Correo/Google del 4 **ya están hechos**. Solo falta asignar el primer administrador (sección siguiente).

1. **Firestore Database** › crear base de datos (si aún no existe).
2. **Firestore › Reglas**: pega el contenido de `firestore.rules` y publica. Sin esto verás `permission-denied`.
   Son reglas **por rol**: la app no funciona con las reglas antiguas (que no conocen la colección `usuarios`).
3. **Authentication › Settings › Authorized domains**: `localhost` viene por defecto; añade tu dominio de producción.
4. **Proveedores** (Authentication › Sign-in method):
   - Correo/Contraseña y Google: no requieren nada más.
   - GitHub: Client ID/Secret de una OAuth App de GitHub con callback `https://biblioteca-digital-alex.firebaseapp.com/__/auth/handler`.
   - Microsoft: App registration en Azure (Entra ID) con el mismo callback.
   - Apple: Services ID, Key y Team ID de Apple Developer.
   - Los botones de GitHub/Microsoft/Apple están ocultos hasta configurarlos: actívalos con `VITE_EXTRA_PROVIDERS=true` en `.env`.
   - Teléfono, Play Games y Game Center: retirados (SMS exige facturación; los otros dos solo existen en los SDK nativos de Android/iOS).

## Despliegue en Firebase Hosting

`firebase.json` y `.firebaserc` ya están configurados (carpeta `dist`, SPA con rewrite a `index.html`, proyecto `biblioteca-digital-alex`). No hace falta `firebase init`.

```bash
npm install -g firebase-tools   # una sola vez por PC
firebase login                  # una sola vez por PC
npm run deploy                  # compila y publica Hosting + reglas de Firestore
```

URL: https://biblioteca-digital-alex.web.app. `npm run deploy` también publica `firestore.rules` (Firebase las valida antes y cancela si tienen errores).

## Primer administrador (una sola vez)

Nadie puede darse a sí mismo un rol distinto de `lector` (lo impiden las reglas), así que el primer admin se asigna a mano:

1. Inicia sesión en la app con tu cuenta. Se crea `usuarios/{tuUid}` con `rol: "lector"`.
2. En **Firebase Console › Firestore › usuarios › (tu documento)** cambia el campo `rol` a `admin`.
3. Vuelve a la app (no hace falta recargar: el rol se escucha en tiempo real). Verás **Usuarios y roles** en el menú.
4. Desde esa pantalla asignas los demás roles. Tu ficha en `lectores` se retira sola al pasar a personal.

## Roles

| Rol | Puede |
|-----|-------|
| `lector` | Ver el catálogo, **reservar** libros (recibe un código) y ver **solo** sus propios préstamos y reservas. No edita su ficha: el personal completa su DNI al entregarle el primer libro. |
| `bibliotecario` | Gestionar libros, categorías, lectores y préstamos. |
| `admin` | Todo lo anterior + asignar roles, borrar historial y cargar el seed. |

Lo que se oculta en la interfaz también se bloquea en `firestore.rules`: aunque alguien use la consola del navegador, el servidor rechaza la operación.

## Uso rápido

1. Inicia sesión (como admin, ver arriba).
2. Con el catálogo vacío, pulsa **Cargar Datos Iniciales (Seed)**: crea 15 categorías, 75 libros con portada, 6 lectores y 7 préstamos coherentes con el stock. Solo funciona con la base vacía, para no descuadrar datos reales.

## Arquitectura

```
src/
├── config/firebase.js          Inicialización de Firebase (App, Firestore, Auth)
├── services/
│   ├── authService.js          Proveedores de acceso, verificación de correo, bloqueo por intentos, perfil y rol (usuarios/)
│   └── firestoreService.js     CRUD + runTransaction (préstamo/devolución/renovación), índice de únicos, roles
├── data/seedData.js            Datos de muestra con contadores derivados
├── context/                    AuthProvider, ToastProvider, LibraryDataProvider (onSnapshot en tiempo real)
├── hooks/useAppContext.js      useAuth, useToast, useLibraryData
├── components/                 Navbar, Sidebar, BookCard, BookModal, LoanModal, ProtectedRoute, …
├── pages/                      Login, Dashboard (personal), Catalogo, Prestamos, Reservas, Lectores, Categorias, Usuarios (solo admin)
├── utils/                      Formato, validadores (ISBN-13 con dígito de control), portadas, motion
└── assets/banner-editorial.svg Ilustración editorial propia
```

## Reglas de negocio

- **Préstamo** (transacción): valida `stockDisponible > 0`, cuenta `activo` y máximo **3 préstamos activos** por lector; crea el préstamo, resta stock (marca `agotado` en 0) y suma `prestamosActivos`. Además rechaza el préstamo si el lector tiene **préstamos vencidos** o **ya tiene ese mismo libro**.
- **Devolución** (transacción): `fechaDevolucion = serverTimestamp()`, `estado = 'devuelto'`, repone stock (`disponible`) y resta `prestamosActivos`.
- **Renovación** (transacción): `renovaciones + 1` y `fechaLimite + 7 días`, solo en préstamos `activo` no vencidos y como **máximo 2 veces**.
- **Atrasados**: un préstamo `activo` con la fecha límite vencida se muestra como `atrasado` (se calcula al mostrar; ya no se escribe desde cada navegador).
- **Unicidad**: ISBN y DNI se reservan en `unicos/{tipo}_{valor}` dentro de la misma transacción, así dos registros simultáneos no pueden duplicarlos.
- Integridad: no se elimina un libro con ejemplares prestados, un lector con préstamos activos, una categoría con libros, ni un préstamo no devuelto. `cantidadLibros` se mantiene en las transacciones de libros.
- **Portadas**: Open Library por ISBN (`?default=false` → 404 si no existe); si falla, se genera una portada editorial SVG, así nunca hay imágenes rotas.

## Seguridad y pruebas

Controles de seguridad y cómo demostrarlos (incluye la prueba de las reglas por rol): `docs/SEGURIDAD-DEMO.md`. Pruebas: `npm test`.
