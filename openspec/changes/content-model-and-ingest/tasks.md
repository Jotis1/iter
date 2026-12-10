# Tasks

## 1. Paquete del modelo

- [x] 1.1 Comprobar `yaml` y `unpdf` antes de instalarlos (AGT-011): autoría, descargas, mantenimiento y `bun audit`. Anotar el resultado en la PR. Si alguna no pasa, proponer una alternativa al responsable antes de seguir. Verificar: la nota está en la descripción de la PR. Resultado: las dos pasan; `bun audit` solo muestra un aviso moderado que ya estaba (`glob`, vía lighthouse, de desarrollo).
- [x] 1.2 Crear el workspace `packages/content` (`me.jotis.iter.content`): `src/`, `test/`, `tsconfig.json` y scripts `build`, `typecheck` y `test`. Entradas en la raíz de `src/` y lo privado en `src/internal/` (STR-006). Usa `yaml` y el mismo rango de zod que la app (VER-010). Verificar: `bun run check:dev` y `turbo run typecheck test --filter me.jotis.iter.content` pasan. Nota: sin script `build`; el paquete exporta su fuente TypeScript, la consumen la app (Next la compila) y Bun, y no hay nada que construir.
- [x] 1.3 Esquemas estrictos de curso, módulo, unidad, apartado (frontmatter y cuerpo), concepto, referencia al origen (`file`, `page`, `quote_sha256`) y revisión. Los estados en archivo son solo `draft` y `reviewed`. Verificar: tests de esquema para cada escenario de «Jerarquía», «Texto de la lección», «Conceptos», «Referencia al origen» y «Estados de revisión» de la spec `course-content`. Entre ellos: un campo desconocido falla, una cita en claro falla y un `published` en archivo falla.
- [x] 1.4 Normalización y hash de citas (NFC, guiones de corte, espacios, comillas, minúsculas; design, decisión 6). Verificar: tests con texto partido en líneas, con comillas tipográficas y con guion de corte, que dan el mismo hash que el texto limpio.
- [x] 1.5 Contrato de tipo de actividad y registro único en `src/activities/index.ts`, con el tipo `test`:
  - esquema: de 3 a 5 opciones, al menos una correcta, sin textos repetidos y con explicación por opción;
  - instrucciones de generación;
  - validación;
  - rúbrica.
  Verificar: tests de cada escenario de la spec `activity-types`, y un test que falla si a un tipo registrado le falta una pieza.
- [x] 1.6 Lectura y validación de una carpeta de contenido:
  - errores con archivo y campo;
  - `id` únicos;
  - padres y apartados que existen;
  - numeración coherente;
  - tipos registrados;
  - Markdown sin HTML.
  Verificar: tests sobre carpetas de ejemplo en `test/fixtures/`, una válida y una con cada error, incluido «Identificador repetido» y «Tipo desconocido».

## 2. Base de datos y carga

- [x] 2.1 Modelos de Prisma `Course`, `Module`, `Unit`, `Section`, `Concept` y `Activity` (design, decisión 3), y su migración, que solo crea tablas. Verificar: `bun run --cwd apps/web db:migrate` crea las tablas en el Postgres local y `prisma migrate diff` no deja nada pendiente.
- [x] 2.2 `apps/web/scripts/sync-content.ts`, que en una transacción hace cuatro cosas: valida con `packages/content`, calcula `contentHash`, hace upsert de lo publicado (`reviewed`) y marca `retiredAt` en lo que falta. Los `draft` nunca se escriben. Verificar: tests de integración contra el Postgres de desarrollo de los escenarios de «Carga idempotente», «Publicación al fusionar» y «Borrador en main». En concreto:
  - dos cargas iguales no escriben nada;
  - un concepto quitado queda retirado y vuelve si se repone;
  - contenido inválido no cambia nada.
  Nota: los tests de integración van en `test/*.db.test.ts`, con su propio `test:db` y su base de datos `iter_sync`. En la CI corren en el job «Navegador», el que tiene Postgres.
- [x] 2.3 Test de Vitest en `apps/web` que valida `apps/web/content/` entero, para que la CI falle con contenido inválido («Validación en el CI»). Verificar: el test falla con un concepto sin definición y pasa con la carpeta real.
- [x] 2.4 `vercel-build` queda en `prisma migrate deploy && next build && bun run scripts/sync-content.ts`. Añadir a Turbo lo que lee la carga, si no está ya (INT-004). Verificar: `bun run check:ci` pasa, y `bun run --cwd apps/web vercel-build` contra el Postgres local construye y carga.
- [x] 2.5 Documentar en `AGENTS.md` y el `README.md` la carpeta `apps/web/content/`, el formato de los archivos y cómo se publica (fusionar es publicar). Verificar: `bun run check:dev` pasa.

## 3. Pipeline de ingesta

- [x] 3.1 Crear el workspace `scripts/ingest` (`me.jotis.iter.ingest`) y añadirlo a los workspaces de la raíz. Script `ingest` en la raíz. `ITER_SOURCES_DIR` va en `.env.example`. Verificar: `bun run check:dev` y `check:names` pasan.
  Nota: `ITER_SOURCES_DIR` va en `scripts/ingest/.env.example`, la carpeta desde la que Bun carga el `.env` del pipeline, y no en el de la app, que no la usa.
- [x] 3.2 Configuración y guardas:
  - falta `ITER_SOURCES_DIR`: error con el nombre de la variable;
  - carpeta dentro del repo (con la ruta real resuelta): se niega;
  - la unidad ya existe y no se pasa `--replace`: se niega antes de cualquier llamada.
  Verificar: tests de «Carpeta sin configurar», «Material dentro del repo» y «Unidad existente».
- [x] 3.3 La llamada al modelo detrás de una función (prompt y esquema de entrada, JSON de salida). La implementación real usa `claude -p`, con las opciones de la decisión 7 comprobadas contra `claude --help` de la versión instalada, en una carpeta temporal con solo la copia del PDF. Verificar:
  - tests con una función falsa;
  - una prueba manual con una llamada de eco, que confirma que solo está disponible la herramienta Read.
  Nota: además de las opciones de la decisión 7 va `--restricted` (Claude Code 2.1.341): ignora los archivos de ajustes y limita las herramientas de archivos a la carpeta de trabajo. La llamada de eco devolvió solo `Read` y `StructuredOutput`, y la respuesta llega en `structured_output`.
- [x] 3.4 Extracción del texto por página con `unpdf`, en memoria, y comprobación de citas con la normalización de 1.4. Verificar: tests de «Cita inventada» con un PDF pequeño de ejemplo creado para el test, no con el material.
- [x] 3.5 Pasos de estructura, generación por apartado, verificación por apartado con veredicto por elemento y un único reintento (design, decisión 6). Los prompts usan las instrucciones y las rúbricas de los tipos, y tratan el material como dato (AGT-010). Las rayas y los puntos medios se cambian por guiones (LNG-005). Verificar: tests con la función falsa de «Unidad generada», «Aprobado», «Segundo rechazo», «Unidad nueva» y «Instrucción en el material».
- [x] 3.6 Escritura de los archivos con el formato de la decisión 2, metadatos de generación en `unit.yaml` (modelo, versión de Claude Code y del pipeline, fecha y SHA-256 del PDF), validación final con `packages/content` e informe en español («Informe de la ejecución»). Verificar: test de la ejecución completa con la función falsa, cuya carpeta resultante pasa la validación.
- [x] 3.7 Documentar en `AGENTS.md` el comando `ingest`, sus opciones y qué necesita en local. Verificar: el comando documentado arranca y muestra la ayuda.

## 4. Primera unidad

- [x] 4.1 Lanzar el pipeline sobre la unidad 1 de CIS (`CIS_01_Contenidos_VI.pdf`) desde la máquina del responsable. El informe va en la descripción de la PR, con lo rechazado primero. Verificar: los archivos están en `apps/web/content/integracion-social/cis/01-la-dinamica-social/`, la validación pasa y `git status` no muestra ningún archivo del material.
- [x] 4.2 Revisar que la preview carga la unidad en su rama de Neon. Verificar: el log del build muestra la carga con el número de apartados, conceptos y tests publicados, y una segunda carga del mismo commit no escribe nada.

## 5. Norma de fusión

- [x] 5.1 Alinear la spec principal `standards-compliance` con AGT-007 (requisito «Todo entra por PR con la puerta en verde»), como recoge el delta de este cambio. No hace falta tocar código: `openspec/config.yaml` y `AGENTS.md` ya lo dicen desde la PR #4. Verificar: `openspec validate content-model-and-ingest --strict` pasa.

## Workflow follow-up

- Abrir la PR de `feat/content-model-and-ingest` con la CI en verde y los casos sin norma anotados (PRO-003). La fusiona el responsable, o el agente con su permiso expreso para esa PR (AGT-007).
- Archivar el cambio con `/opsx:archive` cuando esté fusionado y la unidad 1 se vea cargada en producción.
- Propuestas para Regula, al final y sin bloquear nada: el paquete compartido de comprobaciones, el componente de enlace de salto, `headingLevel` en `EmptyState`, aclarar SEC-017 y añadir Iter a la tabla de iconos de app.
