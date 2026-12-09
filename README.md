# Iter

La app de estudio de la suite jotis.me ([iter.jotis.me](https://iter.jotis.me)). No es un banco de tests: convierte el material de un curso en lecciones con texto y actividades, al estilo de Codecademy, y guarda el progreso de cada cuenta.

## Arrancar

Requiere [Bun](https://bun.sh) y Docker.

```sh
bun install                        # dependencias de todos los workspaces
cp apps/web/.env.example apps/web/.env  # y rellenar las variables (ver abajo)
docker compose up -d               # Postgres de desarrollo
bun run --cwd apps/web db:migrate  # migraciones
bun run --cwd apps/web dev         # la app en http://localhost:3000
```

Otros comandos:

```sh
bun run build                      # build de la app
bun run test                       # tests unitarios
bun run --cwd apps/web test:e2e    # tests de navegador, con el Postgres arrancado
bun run typecheck                  # tipos
bun run lint                       # Biome
```

Para entrar en local hace falta un cliente OAuth de Google con `http://localhost:3000/api/auth/callback/google` como redirección (ver «Puesta en marcha»).

| Carpeta     | Contenido                                         |
| ----------- | ------------------------------------------------- |
| `apps/web`  | La app Next.js                                    |
| `packages/` | Lo que comparten la app y el pipeline (aún vacío) |
| `scripts/`  | Comprobaciones del repo y herramientas del CI     |
| `openspec/` | Specs y cambios                                   |

Las normas son las de [Regula](https://regula.jotis.me/standards/). Cómo se trabaja con agentes, en [AGENTS.md](AGENTS.md).

## Licencia

MIT, solo para el código de este repositorio.
