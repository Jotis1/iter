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
bun run --cwd apps/web test:db     # tests de la carga del contenido, con el Postgres arrancado
bun run typecheck                  # tipos
bun run lint                       # Biome
```

Para entrar en local hace falta un cliente OAuth de Google con `http://localhost:3000/api/auth/callback/google` como redirección (ver «Puesta en marcha»).

| Carpeta            | Contenido                                                        |
| ------------------ | ---------------------------------------------------------------- |
| `apps/web`         | La app Next.js                                                   |
| `apps/web/content` | El contenido de los cursos, en Markdown y YAML                   |
| `packages/content` | El modelo de contenido: esquemas, tipos de actividad y validación |
| `scripts/`         | Comprobaciones del repo y herramientas del CI                    |
| `openspec/`        | Specs y cambios                                                  |

Las normas son las de [Regula](https://regula.jotis.me/standards/). Cómo se trabaja con agentes, en [AGENTS.md](AGENTS.md).

## Contenido

El contenido de los cursos vive en [`apps/web/content/`](apps/web/content/README.md), en archivos Markdown y YAML revisables en una PR. **Fusionar es publicar:** el último paso del build de Vercel valida la carpeta y carga en la base de datos lo que está en `reviewed`; lo que está en `draft` nunca se carga, y lo que se quita queda retirado sin borrarse. En una vista previa se carga en su rama de Neon.

El material original de los cursos no está en el repositorio: solo se cita por página y por el hash de la cita.

Con sesión, cada curso se lee en `/courses/<curso>`: sus unidades, el índice de apartados y cada apartado con su texto y sus actividades al final: tests, verdadero o falso, emparejar, ordenar y completar huecos. Cada actividad se corrige en el servidor al responderla, y cada respuesta queda guardada en la cuenta con su fecha; un apartado cuenta como leído cuando se han respondido todas sus actividades.

Cada concepto respondido vuelve para repasarlo a los 1, 3, 7, 16 o 35 días, según se acierte (cajas de Leitner): un fallo lo devuelve al principio. El índice de cada unidad dice cuántos conceptos tocan hoy y lleva a su repaso, que pregunta una actividad de cada uno, del tipo que sea, con sus piezas barajadas. Los días se cuentan en la hora de España peninsular.

## Puesta en marcha

Lo hace el responsable del proyecto, una vez. Los agentes no tocan estas cuentas.

1. **Google.** En Google Cloud, un cliente OAuth de tipo «Aplicación web», con la pantalla de consentimiento en «Externo» y los permisos `openid`, `email` y `profile`.
   - Orígenes autorizados: `http://localhost:3000` y `https://iter.jotis.me`.
   - URI de redirección: `http://localhost:3000/api/auth/callback/google` y `https://iter.jotis.me/api/auth/callback/google`.
2. **Vercel.** Un proyecto importado de este repositorio, con `apps/web` como directorio raíz. `apps/web/vercel.json` ya fija el build, con las migraciones, y cuándo no desplegar.
3. **Neon.** Desde el Marketplace de Vercel (Storage), enlazado al proyecto. Da `DATABASE_URL` y `DATABASE_URL_UNPOOLED`.
4. **Variables** del proyecto en Vercel. Son secretos, así que solo viven ahí y en tu `.env`:

   | Variable               | Valor                                                                         |
   | ---------------------- | ----------------------------------------------------------------------------- |
   | `BETTER_AUTH_SECRET`   | Una cadena aleatoria de 32 caracteres o más: `openssl rand -base64 32`        |
   | `BETTER_AUTH_URL`      | `https://iter.jotis.me`                                                       |
   | `GOOGLE_CLIENT_ID`     | El del cliente OAuth                                                          |
   | `GOOGLE_CLIENT_SECRET` | El del cliente OAuth                                                          |
   | `ITER_ALLOWED_EMAILS`  | Los correos que pueden entrar, separados por comas. Vacía, entra cualquiera.  |

5. **Dominio.** Añadir `iter.jotis.me` al proyecto en Vercel. En Cloudflare, un `CNAME` de `iter` al destino que indique Vercel, en modo «solo DNS» (nube gris), para que el certificado lo gestione Vercel.
6. **Caché de Turbo** (opcional). En GitHub, el secreto `TURBO_TOKEN` y la variable `TURBO_TEAM`. Sin ellos, el CI construye sin caché remota.
7. **Ruleset de `main`**, después de fusionar la primera PR: solo por PR, con la puerta «CI» como check obligatorio.

En los despliegues de vista previa no se puede entrar con Google: el cliente OAuth solo conoce `localhost` e `iter.jotis.me`.

## Licencia

MIT, solo para el código de este repositorio.
