# Design

## Context

El repo está vacío (ver proposal.md). Hay dos referencias en la suite:

- **Regula** define las normas (MCP `regula`, versión 0.11.1 al escribir esto). Su CI es el modelo: detección de cambios, comprobaciones, commits, navegador y puerta. Sus comprobaciones (`scripts/check-dev.ts`, `check-ci.ts`, `check-audit.ts`, `ci-changes.ts`, `ci-gate.ts`) viven en su repo y no se publican como paquete.
- **Scaena** es la referencia del stack: Next 16, Prisma 7 con `@prisma/adapter-neon` en Vercel y `@prisma/adapter-pg` en local, better-auth y `@jotis-me/react`. Es anterior a parte de las normas: no usa `src/`, no es monorepo y no fija las acciones por SHA. De scaena se toma el stack y sus soluciones probadas; las normas se toman de Regula.

## Goals / Non-Goals

**Goals:**
- Que el primer commit de código ya pase todas las normas verificables de Regula que apliquen a una app, con la puerta del CI protegiendo `main`.
- Que los cambios siguientes (contenido, pipeline, lector) solo añadan workspaces y features, sin tocar la base.

**Non-Goals:**
- Borrar la cuenta desde la propia app: en este cambio se pide por el canal que dice `/privacy`. Llegará con el progreso, cuando haya datos propios que borrar.
- Segundo factor propio: ver decisión 5.
- Inicio de sesión en los despliegues de vista previa: ver Open Questions.
- Varios idiomas: catálogo solo en español, preparado para más (LOC-003), sin rutas por idioma.

## Decisions

### 1. Monorepo desde el principio
Workspaces `apps/web` (la app, `me.jotis.iter.web`) y, en la raíz, `scripts/` con las comprobaciones del repo; raíz `me.jotis.iter` (NAM-001). `packages/` aparecerá en el cambio de contenido, cuando el esquema de contenido lo compartan el pipeline y la app.
**Alternativa:** una sola app en la raíz, que STR-002 permite. Se descarta porque el cambio siguiente ya necesita un segundo workspace, y mover la app después ensucia el historial.

### 2. Comprobaciones de normas copiadas de Regula y adaptadas
Se copian los scripts de Regula con sus tests (TST-001), con la versión de origen anotada en su cabecera, y se adaptan a Iter: nombres `me.jotis.iter`, sin las reglas de paquetes publicados (COD-006, COD-007, VER-002 y VER-011 no aplican mientras no haya paquetes publicados).
**Alternativa:** un paquete compartido de comprobaciones publicado desde Regula. Es lo correcto a medio plazo, pero es un cambio en Regula. Según PRO-003, al afectar a más de un proyecto se propondrá allí con OpenSpec. Queda anotado como seguimiento, no se bloquea Iter por ello.

### 3. Estructura de `apps/web/src`
Solo las carpetas que permite STR-004: `app/` (rutas de Next), `components/`, `lib/`, `styles/`, `data/` y `features/`. La autenticación vive en `features/auth/` (STR-005). El catálogo de textos va en `data/messages/es.ts`, con un `t()` tipado propio: las claves son las del objeto español, así que una clave que falta no compila. No se usa next-intl: con un idioma y sin rutas por idioma, sobra (COD-014, COD-015). Tests en `apps/web/test/` y e2e en `apps/web/e2e/` (STR-002).
Rutas en inglés (LNG-004): `/`, `/sign-in`, `/home`, `/privacy` y `/api/auth/[...all]`.

### 4. Base de datos: PostgreSQL con Prisma 7, como scaena
- Cliente con adaptador según la URL: Neon en producción y `pg` en local y en el CI. Es el `db()` de scaena, con una sola instancia por proceso.
- Local: `docker compose` con `postgres:17` (hay Docker Desktop), en un puerto que no choque con otros proyectos. En el CI, el mismo `postgres:17` como servicio del job de navegador.
- Esquema en `apps/web/prisma/schema.prisma`, con los modelos que genera better-auth, más los suyos de límite de intentos (`rateLimit`). El cliente generado va en `src/lib/generated/`, fuera de Git y de Biome (STR-008), y se genera en `postinstall`.
- Migraciones con `prisma migrate dev` en local y `prisma migrate deploy` en el build de Vercel (`vercel-build`), como scaena.

### 5. Autenticación con better-auth y Google
- Un único proveedor social, Google. Sin contraseñas ni enlaces por correo.
- **Lista de acceso:** la variable `ITER_ALLOWED_EMAILS` (correos separados por comas, comparados en minúsculas). Se comprueba en dos sitios:
  - en el hook de better-auth antes de crear usuario o sesión, para que una cuenta rechazada no deje filas, como hace scaena con `mapProfileToUser`;
  - en `requireSession()`, que usan todas las páginas internas, para que quitar un correo de la lista corte el acceso en la siguiente página sin esperar a que caduque la sesión.
- **Protección en dos capas, como scaena:** `proxy.ts` solo mira si hay cookie y redirige a `/sign-in?next=…`, que es barato. La comprobación real de la sesión la hace cada página en el servidor. `next` solo se acepta si empieza por `/` y no por `//`.
- **Límite de intentos (SEC-017):** el `rateLimit` de better-auth con almacenamiento en base de datos. En memoria no sirve en Vercel, porque cada instancia tendría su propio contador. Redis no se usa para no añadir un servicio.
- **Segundo factor (SEC-017):** Iter no tiene contraseñas; el segundo factor lo da la cuenta de Google. Es un caso que la norma no cubre (escrita pensando en contraseñas). Se anota en la PR según PRO-003 y se propone aclararla en Regula.
- Cookie de sesión: la de better-auth (`HttpOnly`, `Secure` en producción, `SameSite=Lax`), 30 días y renovación diaria.

### 6. Interfaz con Regula: lo que existe se usa, no se reinventa
`@jotis-me/react`, `@jotis-me/assets` y `@jotis-me/tokens`, con Tailwind 4, como el ejemplo Next de Regula. Si Regula tiene un componente, un token, un icono o un logo para algo, se usa ese: no se crean componentes, variables CSS, colores ni espaciados propios que lo dupliquen. Antes de escribir una pieza de interfaz se consulta el MCP (`search`, `get_component`). Correspondencia para este cambio:

| Pieza | De Regula |
| --- | --- |
| Botón de entrar | `SocialButton provider="google"` con `SocialGoogleLogo` de `@jotis-me/assets/logos` |
| Cabecera interna con la cuenta y cerrar sesión | `HeaderNav` con `AvatarLabel` y `Dropdown` |
| Cabecera y pie de las páginas públicas | `MarketingNav` y `Footer` |
| Inicio sin cursos | `EmptyState` |
| Páginas 404 y de error | `FeaturedIcon`, el título como `h1` y `Button`, como el 404 de Regula (el título de `EmptyState` es un `h3` y rompe el orden de encabezados) |
| Avisos de la entrada (acceso cerrado, cancelado, demasiados intentos) | `Alert` |
| Título de página | `PageHeader` |
| Icono de la app y favicon | `AppIcon` con `letters="It"` y `hue="rose"` (el único tono libre según el fundamento de marca) |
| Colores, tipografía, espaciado, radios y sombras | tokens de `@jotis-me/tokens`, nada fuera de ellos |

Lo que Regula no tiene se hace solo con sus tokens. En este cambio es el enlace de salto (ACC-003), que no tiene componente. Se anota en la PR según PRO-003 y se propone a Regula, porque lo necesitará toda app de la suite. Se copia la comprobación `check:colors` de scaena para que el CI falle con un color fuera de los tokens. Textos con el tono de la suite (fundamento «Contenido y tono»), todos en el catálogo.

### 7. CI
Un solo workflow `ci.yml`, sin filtros de rutas ni de ramas (INT-001), con `concurrency` que cancela la ejecución anterior (INT-008) y `permissions: contents: read`:
- `changes`: rutas seguras `openspec/**`, `.claude/commands/**` y `.claude/skills/**` (INT-002).
- `checks`: Biome sin avisos, normas de desarrollo, normas de CI, auditoría, y `turbo run build typecheck test`, colores y peso por página.
- `commits`: commitlint y tipografía, solo en PR.
- `browser`: Ubuntu con Postgres 17 como servicio, migraciones, Playwright con axe y Lighthouse para el CLS. En Ubuntu y no en Windows, como Regula, porque Iter no tiene capturas aprobadas que comparar.
- `gate` («CI»): lee el resultado de cada job (INT-003). Es el único check obligatorio del ruleset de `main`.

Acciones fijadas por SHA (SEC-007), caché remota de Turbo si existen el token y el equipo (INT-006) y Dependabot semanal (STK-007, SEC-003).

### 8. Sesiones en los e2e sin puerta trasera
Como scaena: el e2e inserta usuario, cuenta y sesión en el Postgres de pruebas y firma la cookie con el secreto de pruebas (HMAC-SHA256, como better-auth). La app no tiene ninguna ruta ni variable de prueba, así que en producción no hay nada que desactivar.

### 9. Git y GitHub
- `git init` con rama `main`. El primer commit, directo en `main` porque aún no hay remoto ni PR posible, trae solo la planificación: `openspec/`, `.claude/` y `.gitignore`.
- A partir de ahí todo va por rama `tipo/descripcion` (GIT-003), con commits Conventional Commits en español, un cambio por commit, cuerpo con el porqué (GIT-001, GIT-002, GIT-005) y `Co-Authored-By` (AGT-012). Este cambio va en `feat/bootstrap-platform`.
- El repo remoto (privado) y el ruleset de `main` se crean con `gh`, solo con permiso explícito del responsable en ese momento. La PR la abre el agente; la fusiona siempre el responsable (AGT-007, GIT-004).
- Mientras la puerta «CI» no exista en `main`, el ruleset no puede exigirla. Por eso se activa justo después de fusionar la primera PR.

### 10. Despliegue en Vercel
Proyecto con raíz en `apps/web` y dominio `iter.jotis.me`. El DNS de `jotis.me` está en Cloudflare: `iter` es un `CNAME` a Vercel en modo «solo DNS» (nube gris), para que Vercel emita y renueve el certificado y no haya dos proxies con sus cachés y cabeceras encima. `vercel.json` lleva el `ignoreCommand` de Turbo, para desplegar solo si cambia la app (INT-005), y el `buildCommand` con las migraciones.

Cabeceras de seguridad (SEC-012), como pide la norma para Next:
- `headers()` de `next.config.ts`: `Strict-Transport-Security`, `nosniff`, `Referrer-Policy` y `Permissions-Policy`.
- `proxy.ts`: la CSP con un nonce por petición (`script-src` con nonce y `strict-dynamic`, sin `unsafe-inline`; `frame-ancestors 'none'`). El layout pasa el nonce a `theme-init.js`.
- Consecuencia, aceptada por el responsable: Next solo pone el nonce en páginas que se renderizan en cada petición, así que ninguna página es estática. Por eso la comprobación de peso mide contra `next start` y no sobre HTML prerenderizado.

Versión de Node en `engines` (STK-006). Secretos solo en las variables de Vercel: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `ITER_ALLOWED_EMAILS` (SEC-009). `.env.example` en el repo, `.env` fuera.

Vistas previas, decidido por el responsable al montar el proyecto:
- Neon crea una rama de la base de datos para cada vista previa. Así, el `prisma migrate deploy` del build de una PR nunca toca la base de producción.
- En las vistas previas no se puede iniciar sesión: `BETTER_AUTH_URL` apunta a `iter.jotis.me` y Google solo admite esas redirecciones. Sirven para revisar las páginas públicas.
- La integración de Neon añade variables que la app no usa (`AWS_*`, `NEON_AI_GATEWAY_*`, `NEON_DATA_API_URL`) y no se pueden apagar. Se aceptan: el código no las lee.

## Risks / Trade-offs

- [Las comprobaciones copiadas se desvían de las de Regula cuando estas cambien] → Versión de origen en la cabecera de cada script; el paquete compartido (decisión 2) lo resuelve de raíz.
- [Cambiar la lista de acceso obliga a volver a desplegar] → Aceptable mientras sea una beta con pocas personas. Si crece, la lista pasará a la base de datos con su propia pantalla.
- [Google pide verificar la pantalla de consentimiento para cuentas externas] → Con los permisos básicos (`openid`, `email`, `profile`) no hace falta revisión de permisos sensibles, pero sí la página de privacidad y el dominio verificado, que este cambio incluye.
- [Arranque en frío de Neon en la primera petición] → Aceptable para la portada, que no toca la base de datos. Las páginas internas lo notarán poco.
- [El límite de intentos en base de datos añade escrituras] → Solo afecta a las rutas de autenticación, que son pocas peticiones.

## Migration Plan

Proyecto nuevo, sin migración de datos. Pasos que hace el responsable, fuera del código (las tareas los listan):
1. Dar permiso para crear con `gh` el repo privado y, tras la primera fusión, el ruleset de `main` con «CI» como check obligatorio (decisión 9).
2. Crear el proyecto en Vercel y la base de datos en Neon (desde el Marketplace de Vercel). Añadir `iter.jotis.me` en Vercel y crear en Cloudflare el `CNAME` que indique, sin proxy.
3. Crear el cliente OAuth en Google Cloud, con orígenes y redirecciones de `localhost` y de `iter.jotis.me`.
4. Rellenar las variables de entorno en Vercel, con `ITER_ALLOWED_EMAILS` con al menos su correo hasta confirmar la licencia.

Vuelta atrás: el despliegue anterior de Vercel con «Instant Rollback». Las migraciones de este cambio solo crean tablas.

## Open Questions


- **Entrar en las vistas previas.** De momento no se puede (decisión 10). Si hace falta probar con sesión en una vista previa, la vía es el plugin `oAuthProxy` de better-auth, porque Google exige URIs de redirección exactas.
- **Equipo de Turbo para la caché remota.** Probablemente el mismo equipo de Vercel que Regula. Basta con configurar el secreto y la variable.
