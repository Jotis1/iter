# Proposal

## Why

Iter (iter.jotis.me) no existe todavía: el repo solo tiene OpenSpec. Antes del contenido, el pipeline o las actividades hace falta la base sobre la que se construye todo lo demás: el repo con las normas de Regula comprobadas en el CI, la base de datos, las cuentas con Google y un despliegue en Vercel. Es el primero de varios cambios; lo demás (modelo de contenido y pipeline, lector y actividades, repetición espaciada) llega en cambios propios.

## What Changes

- Repo nuevo con la estructura de Regula: monorepo con Bun y Turbo, la app Next.js en `apps/web`, código en `src/`, tests fuera de `src/` (STR-001 a STR-005), Biome, el tsconfig de la guía, `AGENTS.md`, `CLAUDE.md` y `.mcp.json` con el MCP de Regula.
- CI en GitHub Actions al estilo de Regula: detección de cambios con rutas seguras, comprobaciones sin navegador, commits, navegador con Postgres y un job puerta como único check obligatorio. Acciones fijadas por SHA y permisos mínimos.
- Comprobaciones de las normas (desarrollo, CI, auditoría) adaptadas de los scripts de Regula, que hoy no se publican como paquete.
- Base de datos PostgreSQL con Prisma: Docker en local y en el CI, Neon en producción, con las migraciones aplicadas en el despliegue.
- Cuentas con better-auth e inicio de sesión con Google. Sin cuenta solo se ve la portada; todo lo demás pide sesión.
- Acceso restringible por lista de correos en la configuración del despliegue, para poder abrir Iter solo a quien se quiera mientras la licencia del material no esté confirmada.
- Interfaz mínima con Regula (`@jotis-me/react`): portada pública, entrada, una página de inicio vacía para quien tiene sesión y cerrar sesión. Textos en catálogo y con el tono de la suite.
- Despliegue en Vercel con dominio iter.jotis.me.

## Capabilities

### New Capabilities

- `user-accounts`: quién puede entrar en Iter y cómo. Inicio de sesión con Google, sesión, cierre de sesión, lista de acceso y qué páginas piden cuenta.
- `app-shell`: lo común a toda página de Iter. Portada pública, estructura accesible, idioma, metadatos y SEO (lo interno con `noindex`), y textos en catálogo.
- `standards-compliance`: cómo cumple Iter las normas de Regula. Las comprobaciones del CI y el job puerta que bloquean una PR que se sale de ellas.

### Modified Capabilities

Ninguna: no hay specs previas.

## Impact

- Repo nuevo (privado), sin código previo. Hay que hacer `git init` y crear el repo remoto en GitHub.
- Dependencias: las de scaena (Next, React, Prisma, better-auth, zod, `@jotis-me/react`) y las herramientas de Regula (Turbo, Biome, Vitest, Playwright, commitlint).
- Servicios externos que debe configurar el responsable: proyecto en Vercel, base de datos en Neon, cliente OAuth de Google y el dominio iter.jotis.me. Sus secretos van en las variables de entorno de Vercel, nunca en el repo (SEC-009).
- Fuera de este cambio: el contenido, `sources/`, el pipeline de generación y verificación, el lector, las actividades, el progreso y la repetición espaciada.
