# Tasks

## 1. Repo y monorepo

- [x] 1.1 `git init` con rama `main`, `.gitignore` (builds, cachés, `.env`, `src/lib/generated`, resultados de tests; STR-008 y AGT-005) y `.gitattributes`. Primer commit en `main` solo con la planificación (`chore: planificación inicial con OpenSpec`) y, desde ahí, rama `feat/bootstrap-platform` (design, decisión 9). Verificar: `git log` tiene ese commit y `git status` no muestra nada de lo ignorado tras un build.
- [x] 1.2 Con permiso explícito del responsable: crear con `gh repo create` el repo privado y subir `main`. Verificar: `gh repo view` lo muestra privado.
- [x] 1.3 Raíz `me.jotis.iter` con Bun (`packageManager`), workspaces `apps/*`, `packages/*` y `scripts`, Turbo (`turbo.json` con `build`, `typecheck` y `test`, más las entradas que lee el despliegue; INT-004), `tsconfig.base.json` con los siete flags (COD-001) y `biome.json` con el bloque de la guía (STK-004), todo tomado de Regula. Verificar: `bun install` y `bunx biome ci --error-on-warnings .` pasan.
- [x] 1.4 `AGENTS.md` (comandos, estructura y dónde están las normas; AGT-001), `CLAUDE.md` que solo importa `AGENTS.md` (AGT-002), `.mcp.json` con el MCP de Regula (AGT-003), `README.md` con cómo arrancar (DOC-005), `SECURITY.md` (SEC-010) y `LICENSE`. Verificar: los pasos del README funcionan en limpio.
- [x] 1.5 commitlint (`.commitlintrc.json` convencional) y Dependabot semanal para Bun y GitHub Actions, con las actualizaciones de seguridad (STK-007, SEC-003). Verificar: `bunx commitlint --from HEAD~1` pasa sobre el primer commit.

## 2. Comprobaciones de normas

- [x] 2.1 Copiar de Regula `check-dev`, `check-ci`, `check-audit`, `check-commit-typography`, `ci-changes` y `ci-gate` con sus tests en `scripts/`, con la versión de origen en la cabecera y adaptados a Iter (nombres `me.jotis.iter`, sin las reglas de paquetes publicados). Verificar: `bun test scripts/` pasa, y los casos de la spec (test dentro de `src`, paquete llamado `web`, acción sin SHA) hacen fallar la comprobación nombrando la norma.
- [x] 2.2 `audit-exceptions.json` y `standards-exceptions.json` vacíos, con su formato de caducidad. Verificar: `bun run check:audit` pasa.
- [x] 2.3 Comprobación de colores fuera de los tokens, tomada de scaena. Verificar: un test con un `#4f46e5` en un archivo de prueba la hace fallar.

## 3. App Next y base de datos

- [x] 3.1 `apps/web` (`me.jotis.iter.web`) con Next 16, React 19, Tailwind 4, `@jotis-me/react`, `@jotis-me/assets` y `@jotis-me/tokens`, con `src/` limitado a las carpetas de STR-004, `test/` y `e2e/`, y `engines.node` (STK-006). Verificar: `bunx turbo run build typecheck` pasa y `bun run check:dev` no se queja de la estructura.
- [x] 3.2 `docker-compose.yml` con `postgres:17` en un puerto propio, y `.env.example` con todas las variables (sin valores reales; SEC-009). Verificar: `docker compose up -d` y `pg_isready` responden.
- [x] 3.3 Prisma 7 en `apps/web/prisma`: esquema de better-auth y de `rateLimit`, cliente generado en `src/lib/generated` en `postinstall`, y `db()` con el adaptador Neon o `pg` según la URL, como scaena. Verificar: `bunx prisma migrate dev` crea la primera migración, y un test unitario de `isNeon` cubre las dos URLs.
- [x] 3.4 `env()` validado con zod, que falla al usarse y no en el build (así `next build` no necesita secretos). Verificar: tests de variable que falta y de lista de acceso con espacios y mayúsculas.

## 4. Interfaz común

- [x] 4.1 Catálogo `src/data/messages/es.ts` con un `t()` tipado y los textos del cambio, con el tono de la suite (fundamento «Contenido y tono»). Verificar: un test de tipos falla con una clave que no existe.
- [x] 4.2 Layout raíz con `lang="es"`, temas claro y oscuro de los tokens, enlace de salto hecho con `@jotis-me/tokens` (no hay componente en Regula; anotar para proponerlo) y región principal. Usar `AppIcon` con `letters="It"` y `hue="rose"` para el icono y el favicon. Verificar: e2e del salto al contenido con el teclado.
- [x] 4.3 Portada `/` con `MarketingNav`, `Footer` y `SocialButton` de Google, y `/privacy`, con título, descripción, canonical y tarjeta para redes. `robots.txt` y `sitemap.xml` solo con lo público. Verificar: tests de metadatos y de sitemap, y e2e con axe en los dos temas.
- [x] 4.4 Páginas 404 y de error propias, con `noindex`, `FeaturedIcon` y `Button` (design, decisión 6). Verificar: e2e de `/no-existe` (404, enlace a la portada, axe).

## 5. Cuentas

- [x] 5.1 better-auth con Google, sesión de 30 días con renovación, cookie `HttpOnly`, `Secure` y `SameSite=Lax`, y `rateLimit` en base de datos para las rutas de autenticación. Ruta `/api/auth/[...all]`. Verificar: tests unitarios de la configuración (cookies y límite) con la base de datos en memoria.
- [x] 5.2 Lista de acceso `ITER_ALLOWED_EMAILS` en el hook antes de crear usuario o sesión, y otra vez en `requireSession()`. Verificar: tests de correo fuera de la lista (sin filas creadas), dentro con otras mayúsculas, lista vacía y correo quitado con la sesión abierta.
- [x] 5.3 `proxy.ts` que redirige sin cookie a `/sign-in?next=…`, y validación de `next` (solo rutas propias, nunca `//`). Verificar: tests de `next` con otro dominio, `//evil` y una ruta interna.
- [x] 5.4 `/sign-in` con `SocialButton` y `Alert` para los avisos (cancelado, acceso cerrado, demasiados intentos), y `noindex`. Verificar: e2e de cada aviso por su parámetro de error, con axe.
- [x] 5.5 `/home` con `HeaderNav`, `AvatarLabel` y `Dropdown` para cerrar sesión, `PageHeader` y `EmptyState` sin cursos. Cerrar sesión invalida la sesión en el servidor. Verificar: e2e con una sesión creada en la base de datos (usuario, cuenta y sesión, más la cookie firmada, como scaena): ve su nombre, cierra sesión, la cookie vieja ya no vale y volver atrás lleva a `/sign-in`.

## 6. CI

- [x] 6.1 `.github/workflows/ci.yml` con los jobs `changes`, `checks`, `commits`, `browser` (Postgres 17 como servicio, migraciones, Playwright y Lighthouse) y la puerta «CI». Acciones por SHA, `permissions` mínimos, `concurrency` y caché de Turbo opcional. Verificar: `bun run check:ci` pasa y los tests de `ci-changes` cubren «solo openspec» y «openspec y código».
- [x] 6.2 Presupuesto de peso por página pública y Lighthouse con el CLS como puerta (PRF-002, PRF-003). Verificar: `check:weight` pasa con el build y falla si se baja el presupuesto a propósito en un test.

## 7. Despliegue

- [x] 7.1 `apps/web/vercel.json` con `ignoreCommand` de Turbo (INT-005), las cabeceras de seguridad en `next.config.ts` y la CSP con nonce en `proxy.ts` (SEC-012, design, decisión 10), y el script `vercel-build` con `prisma migrate deploy`. Verificar: `check:ci` lo acepta y el build en Vercel termina (comprobado con el primer despliegue real).
- [x] 7.2 Pasos del responsable, escritos en el README (este agente no los hace): proyecto en Vercel con raíz `apps/web`; Neon desde el Marketplace; cliente OAuth de Google con `localhost` e `iter.jotis.me`; `CNAME` de `iter` en Cloudflare sin proxy; variables de entorno con `ITER_ALLOWED_EMAILS`. Verificar: el responsable confirma cada paso (confirmado: rama de Neon por vista previa y entrada con Google en producción).
- [x] 7.3 Abrir con `gh pr create` la PR de `feat/bootstrap-platform`, con el CI en verde y los casos sin norma anotados (PRO-003); la fusiona el responsable. Después, con su permiso, crear con `gh api` el ruleset de `main` con «CI» como único check obligatorio y sin push directo (GIT-004, INT-003). Verificar en producción: la portada responde en `https://iter.jotis.me` con las cabeceras de seguridad, se entra con Google con un correo de la lista y uno fuera de la lista ve el aviso. Hecho: la PR #1 la fusionó el responsable y la #3 el agente con su permiso (AGT-007); el repo pasó a público para poder tener el ruleset, que GitHub no ofrece en repos privados del plan gratuito; en producción, la cuenta fuera de la lista ve el aviso.

## Workflow follow-up

- Proponer en Regula, con OpenSpec: un paquete compartido con las comprobaciones de normas, un componente de enlace de salto, aclarar SEC-017 para apps sin contraseña, añadir Iter a la tabla de iconos de app y un `headingLevel` en `EmptyState` (su título es siempre un `h3`).
- Archivar el cambio con `/opsx:archive` cuando la PR esté fusionada y verificada en producción.
