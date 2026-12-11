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
bun run --cwd apps/web test:db     # tests de la carga del contenido, con el Postgres arrancado
bun run typecheck                  # comprueba los tipos
bun run lint                       # Biome: lint y formato
```

Antes de subir, además, las comprobaciones de las normas:

```sh
bun test scripts/      # tests de las comprobaciones
bun run check:dev      # normas de desarrollo (estructura, código, agentes, dependencias...)
bun run check:ci       # normas del CI
bun run check:audit    # auditoría de dependencias
bun run check:colors   # colores solo de los tokens de Regula
bun run check:names    # nombres de los paquetes del workspace
bun run check:weight   # peso por página pública, sobre el build
bun run --cwd apps/web test:lighthouse  # Lighthouse en móvil, sobre el build
```

## Estructura

| Carpeta            | Contenido                                                         |
| ------------------ | ----------------------------------------------------------------- |
| `apps/web`         | La app Next.js de iter.jotis.me                                   |
| `apps/web/content` | El contenido de los cursos, en Markdown y YAML                    |
| `packages/content` | El modelo de contenido: esquemas, tipos de actividad y validación |
| `scripts/`         | Comprobaciones del repo y herramientas del CI                     |
| `openspec/`        | Specs y cambios                                                   |

## Contenido

- El contenido vive en `apps/web/content/`; su formato está en [su README](apps/web/content/README.md) y los esquemas, en `packages/content`.
- **Fusionar es publicar.** El último paso de `vercel-build` (`scripts/sync-content.ts`) valida la carpeta y carga lo que está en `reviewed`, en una transacción. Si algo no valida, el despliegue falla sin tocar la base de datos.
- Lo que está en `draft` nunca se carga. Lo que se quita o vuelve a `draft` queda retirado (`retiredAt`), no se borra.
- Un agente no pasa nada a `reviewed` a mano: eso lo hace el verificador del pipeline. La excepción es una PR de correcciones que la persona responsable ha pedido. En ella, el agente pasa a `reviewed` lo que ella ha resuelto o confirmado, con `review` en `verdict: approved` y `by: person`; su revisión de la PR es la revisión humana.
- **Tipos de actividad:** `test`, `true-false` (verdadero o falso), `matching` (emparejar), `ordering` (ordenar) y `gaps` (completar huecos). Se corrigen todo o nada, con el detalle de cada pieza. Los componentes de los cuatro últimos comparten `src/features/activities/answer.tsx`.
- **Ninguna pieza que llega al navegador dice su lugar en la solución:** emparejar, ordenar y huecos nombran por su texto lo que su índice delataría, y por eso sus textos no se repiten.
- Un tipo de actividad nuevo es una carpeta en `packages/content/src/activities/` con su contrato completo (esquema, generación, validación, rúbrica, `prompt`, `answer` y `grade`), una línea en su `index.ts` y su componente en `apps/web/src/features/activities/registry.tsx`. El componente avisa de cada corrección con `useActivityEvents().onResult`. Nada más cambia: un test de la app falla si un tipo registrado no tiene componente.
- El material original nunca entra en el repo: se cita por archivo, página y SHA-256 de la cita.

### Lector y progreso

- **Rutas:** `/courses/<curso>`, `/courses/<curso>/<unidad>` y `/courses/<curso>/<unidad>/<número>` (por ejemplo `/courses/integracion-social/cis-01/2.1.1`). Todas piden sesión.
- **Lo visible:** el lector solo enseña lo que no está retirado y cuyos padres tampoco lo están (`src/features/reader/content.ts`).
- **La solución no sale del servidor** hasta responder: la página manda el `prompt` del tipo, y la acción `answerActivity` corrige con `grade` y guarda la respuesta con el usuario de la sesión.
- **El progreso** son solo las respuestas (`activity_answer`), sin borrar las anteriores. Un apartado está leído cuando cada una de sus actividades visibles tiene al menos una respuesta; se calcula, no se guarda.
- **El texto de la lección** usa la clase `.prose`, copiada de la web de Regula en `globals.css` hasta que Regula la publique en un paquete.
- **Los e2e** cargan su propio contenido (`apps/web/e2e/content/`) con `scripts/sync-content.ts`, no el real.

### Repaso

- **Ruta:** `/courses/<curso>/<unidad>/review`. El índice de la unidad avisa de cuántos conceptos tocan hoy y enlaza a ella; la página del curso lo dice en cada unidad.
- **Cajas de Leitner por concepto** (`src/features/review/schedule.ts`): vuelve a 1, 3, 7, 16 o 35 días. Un fallo lo devuelve a la caja 1; un acierto lo sube solo si ya tocaba.
- **El calendario se calcula** a partir de `activity_answer`, sin tabla propia: cambiar una regla no migra nada. Las respuestas a tests retirados siguen contando.
- **«Hoy»** son días naturales de `Europe/Madrid`. Las funciones reciben `now`, para probarlas.
- **Las actividades se barajan** en cada visita: el `prompt` recibe `random`. El test nombra cada opción por su índice en el archivo (`id`); los tipos donde el índice es la solución, por su texto.
- **Un componente de actividad** llama a `useActivityEvents().onResult` tras corregir: el repaso lo escucha para ofrecer la siguiente pregunta.
- **Los e2e del repaso** escriben respuestas con fechas pasadas (`apps/web/e2e/answers.ts`).

### Tema

- **Sistema, Claro u Oscuro,** como en la web de Regula. Se elige en la fila «Tema» del desplegable de la cuenta (`src/features/auth/account-menu.tsx`, con `src/features/theme/theme.ts`).
- **Se guarda en el navegador** con la clave `iter-tema` (`claro` u `oscuro`). «Sistema» no guarda nada y sigue al sistema.
- **Se aplica antes de pintar** en `public/theme-init.js`, que pone `dark-mode` y `data-tema` en `<html>`. Los e2e fijan el tema con `openIn` (`e2e/a11y.ts`).
- **`apps/web/AGENTS.md` lo escribe `next dev`,** que lo reescribe si cambia: no se edita a mano, y la comprobación de tipografía no lo mira.

### Ingesta de una unidad

```sh
bun run ingest --course integracion-social --module cis --unit 1 --pdf "CIS_01_Contenidos_VI.pdf"
bun run ingest ... --add-activities --sections 1.1   # medir con un apartado
bun run ingest --help              # todas las opciones
```

- **Qué hace:**
  - convierte el PDF una vez con `pdftotext`, sin IA, a un `.md` junto al PDF, con una marca por página: es la única fuente de la verdad;
  - con ese material, pide la estructura y el contenido de cada apartado (su lección, sus conceptos y tres actividades por concepto, de tipos distintos);
  - comprueba cada cita contra su página del material;
  - pasa cada apartado por un verificador con el contexto limpio y un reintento;
  - escribe la unidad en `apps/web/content/<curso>/<módulo>/` solo si tiene todos sus apartados, en dos fases: la anterior no se borra hasta que la nueva está en su sitio;
  - muestra el informe en español, con el consumo.
- **Dos modos:**
  - por defecto, la suscripción: cada llamada es `claude -p` con un prompt de sistema propio, sin herramientas, sin servidores MCP ni ajustes del usuario;
  - con `--api`, la API de Anthropic en lotes, a mitad de precio: cada fase va en un lote, y el material, en la caché de una hora.
- **Modelos:** Sonnet 5.5 para todo, por defecto: en la unidad 1 generó como Opus por la mitad, y verificó con más criterio que Haiku. Se cambian con `ITER_MODEL_STRUCTURE`, `ITER_MODEL_GENERATE` e `ITER_MODEL_VERIFY`.
- **Qué necesita en local:**
  - `ITER_SOURCES_DIR` en `scripts/ingest/.env` (copia `scripts/ingest/.env.example`): la carpeta del material, fuera del repo. Si está dentro, se niega.
  - `pdftotext` (Poppler o Xpdf). En Windows viene con MSYS2; en macOS, `brew install poppler`; en Linux, `poppler-utils`.
  - Sin `--api`: Claude Code instalado y con sesión iniciada.
  - Con `--api`: `ant auth login` o `ANTHROPIC_API_KEY`. Nada de esto entra en el repo ni en el informe.
- **Lo que queda fuera del repo, junto al PDF:** el material (`<PDF>.md`) y la carpeta de trabajo `.iter-ingest/<unidad>/`, con lo que termina cada apartado. Se borra al escribir la unidad.
- **Retomar:** si se para por el límite de uso, por el saldo o por las credenciales, el informe dice el motivo, cuándo se repone y el comando para seguir, que es el mismo. Solo se piden los apartados que faltan. `--fresh` descarta lo guardado.
- **Opciones:**
  - `--replace`: sin ella, una unidad que ya existe no se toca.
  - `--add-activities`: no genera la unidad; añade a cada concepto las actividades que le faltan para tener tres de tipos distintos. Las lecciones, los conceptos y sus actividades no cambian.
  - `--sections <números>`: solo esos apartados, para medir el consumo; no escribe la unidad y una ejecución completa los reutiliza.
  - `--concurrency <n>`: apartados a la vez (2 por defecto; con `--api`, todos).
  - `--report <archivo>`: guarda también el informe, para pegarlo en la PR.
- **Coste:** cada ejecución gasta la cuota de la suscripción o el saldo de la API del responsable. Antes de una unidad completa, se mide con `--sections`.
- **Después:** el informe va en la descripción de la PR, con lo rechazado primero. Lo que el verificador rechazó dos veces queda en `draft` y no se publica.
- Solo lo lanza el responsable, en su máquina: ni la CI ni un agente en la nube tienen el material.

## Cómo se trabaja

- Las normas son las de Regula, en <https://regula.jotis.me/standards/>. No se copian aquí: se consultan con el MCP de Regula (`.mcp.json`, herramientas `list_standards` y `get_standard`).
- La interfaz usa los componentes de `@jotis-me/react`, los logos e iconos de `@jotis-me/assets` y los tokens de `@jotis-me/tokens`. Si Regula ya tiene algo, se usa eso: no se crean componentes, variables ni colores que lo dupliquen. Antes de escribir interfaz se busca en el MCP (`search`, `get_component`).
- Todo cambio no trivial pasa por OpenSpec antes del código: `/opsx:propose`, `/opsx:apply` y `/opsx:archive`.
- Todo entra en `main` por PR desde una rama `tipo/descripcion`, con la puerta «CI» en verde. El agente abre la PR; la fusiona la persona responsable, o el agente si ella se lo permite expresamente para esa PR (AGT-007).
