# Iter

La app de estudio de la suite jotis.me ([iter.jotis.me](https://iter.jotis.me)). Convierte el material de un curso en lecciones con texto y actividades. Iter no genera nada en vivo: pinta contenido ya generado y verificado, y guarda el progreso de cada cuenta.

## Comandos

Requiere [Bun](https://bun.sh) y Docker (para el Postgres de desarrollo). Todo se lanza desde la raíz.

```sh
bun install                        # instala las dependencias de todos los workspaces
docker compose up -d               # arranca el Postgres de desarrollo
bun run --cwd apps/web db:migrate  # aplica las migraciones en el Postgres local
bun run --cwd apps/web dev         # arranca la app (http://localhost:3000)
bun run build                      # construye la app
bun run test                       # tests unitarios de todos los workspaces
bun run --cwd apps/web test:e2e    # tests de navegador (Playwright), con el Postgres arrancado
bun run typecheck                  # comprueba los tipos
bun run lint                       # Biome: lint y formato
```

Antes de subir, además, las comprobaciones de las normas:

```sh
bun test scripts/      # tests de las comprobaciones
bun run check:dev      # normas de desarrollo (estructura, código, agentes, dependencias...)
bun run check:ci       # normas del CI
bun run check:audit    # auditoría de dependencias
bun run check:weight   # peso por página pública, sobre el build
bun run --cwd apps/web test:lighthouse  # Lighthouse en móvil, sobre el build
```

## Estructura

| Carpeta     | Contenido                                               |
| ----------- | ------------------------------------------------------- |
| `apps/web`  | La app Next.js de iter.jotis.me                         |
| `packages/` | Lo que comparten la app y el pipeline (aún vacío)       |
| `scripts/`  | Comprobaciones del repo y herramientas del CI           |
| `openspec/` | Specs y cambios                                         |

## Cómo se trabaja

- Las normas son las de Regula, en <https://regula.jotis.me/standards/>. No se copian aquí: se consultan con el MCP de Regula (`.mcp.json`, herramientas `list_standards` y `get_standard`).
- La interfaz usa los componentes de `@jotis-me/react`, los logos e iconos de `@jotis-me/assets` y los tokens de `@jotis-me/tokens`. Si Regula ya tiene algo, se usa eso: no se crean componentes, variables ni colores que lo dupliquen. Antes de escribir interfaz se busca en el MCP (`search`, `get_component`).
- Todo cambio no trivial pasa por OpenSpec antes del código: `/opsx:propose`, `/opsx:apply` y `/opsx:archive`.
- Todo entra en `main` por PR desde una rama `tipo/descripcion`, con la puerta «CI» en verde. El agente abre la PR; la fusiona la persona responsable, o el agente si ella se lo permite expresamente para esa PR (AGT-007).
