# Tasks

## 1. Base: SDK, modelos y coste

- [ ] 1.1 Comprobar `@anthropic-ai/sdk` (AGT-011: autoría, descargas, mantenimiento, auditoría) e instalarlo en `scripts/ingest` con versión exacta (design, decisión 10). Verificar: `check:audit` y `check:dev` en verde.
- [ ] 1.2 Tabla de modelos por tarea con sus valores por defecto y las variables `ITER_MODEL_*`, y tabla de precios (design, decisión 4). Verificar: tests unitarios de los valores por defecto, de una variable que cambia un modelo y de un modelo sin precio.
- [ ] 1.3 Suma del `usage` por modelo y coste estimado, que incluye la escritura y la lectura de caché (design, decisión 9). Verificar: tests unitarios con `usage` de ejemplo y un modelo sin precio que da el coste como desconocido.

## 2. Llamadas a la API

- [ ] 2.1 Reescribir `model.ts` para la API:
  - `messages.parse` con `output_config.format`, streaming, pensamiento adaptativo y esfuerzo por tarea;
  - sin `tools`;
  - el prefijo fijo con el Markdown y `cache_control` (design, decisiones 2 y 3).

  Verificar: un test que construye la petición sin enviarla y comprueba que no hay `tools`, que el Markdown va en el prefijo con `cache_control` y que lo que cambia va después.
- [ ] 2.2 Clasificar los errores de la API según paren la ejecución o no (design, decisión 6), con las clases del SDK. Verificar: tests unitarios de 401, 402, 403, 429 tras los reintentos y de un error de validación, que no para.
- [ ] 2.3 Comprobar las credenciales antes de empezar, con una llamada barata. Verificar: un test con un `Model` falso que falla con 401 y la ingesta termina sin llamar a nada más.
- [ ] 2.4 Quitar `claude -p`:
  - la carpeta temporal con la copia del PDF;
  - la comprobación de `claude --version`;
  - la petición «Léelo con la herramienta Read» de `prompts.ts`.

  Verificar: `grep` sin `claude -p` ni `Read` en `scripts/ingest/src`, y los tests en verde.

## 3. El Markdown del material

- [ ] 3.1 La petición de conversión a Sonnet, con el PDF como documento, y su esquema `{ pages: [{ page, markdown }] }` (design, decisión 1). Verificar: un test con un `Model` falso que devuelve las páginas.
- [ ] 3.2 La comprobación página a página contra `unpdf`: sin palabras inventadas y al menos un 95 % de las palabras de la página. Verificar: tests unitarios de una página idéntica, de una con una palabra inventada, de una a la que le falta un párrafo y de una sin la cabecera repetida, que pasa.
- [ ] 3.3 Guardar el Markdown junto al PDF, con el SHA-256 y las marcas de página, y reutilizarlo solo si el SHA-256 coincide. Verificar: tests de «Primera vez», «Conversión reutilizada» (sin llamar al modelo), «PDF cambiado» y «Página que no coincide».
- [ ] 3.4 Que la estructura, la generación y la verificación reciban el Markdown en lugar del PDF. Verificar: los tests del pipeline en verde, con el Markdown en las peticiones del `Model` falso.

## 4. Retomar y escribir

- [ ] 4.1 Carpeta de trabajo en `<ITER_SOURCES_DIR>/.iter-ingest/<unidad>/`, con `run.json`, `structure.json` y un archivo por apartado escrito de forma atómica (design, decisión 5). Verificar: un test de «Ejecución cortada», que solo llama al modelo para los apartados que faltan, y otro de «Derivados fuera del repo».
- [ ] 4.2 Descartar la carpeta de trabajo si cambian el PDF, el modo o la versión del pipeline, y con `--fresh`. Verificar: tests de cada caso.
- [ ] 4.3 Parar en el primer error que para y dejar el informe con el motivo y cómo retomar. Verificar: un test con un `Model` falso que da 402 en el tercer apartado, no hace más llamadas y guarda los dos primeros.
- [ ] 4.4 El primer apartado solo y el resto en paralelo cuando ya ha empezado a responder (design, decisión 3). Verificar: un test con un `Model` falso que registra el orden de las llamadas.
- [ ] 4.5 Escritura en dos fases: la carpeta nueva, la validación, los renombrados, la vuelta atrás y el borrado de la anterior (design, decisión 7). Verificar: tests de «Apartados que faltan» (el repo no cambia), de «Sustitución que falla» (la unidad anterior queda igual) y de un borrado de la anterior que falla, con el aviso en el informe.
- [ ] 4.6 `--sections <números>`, para generar solo esos apartados (sirve para medir). Esa ejecución no escribe en el repo y deja los apartados en la carpeta de trabajo. Verificar: un test que pide `1.1` y solo genera ese apartado.
- [ ] 4.7 `unit.yaml`:
  - `claude_code` pasa a ser opcional en `packages/content`;
  - se añaden `verifier` y `sdk`, opcionales;
  - la ingesta los rellena.

  Verificar: tests de `packages/content` con una unidad antigua y una nueva, y `bun run test` en verde.

## 5. Añadir actividades

- [ ] 5.1 Leer del repo una unidad que existe, con sus apartados, conceptos y actividades, y calcular lo que falta a cada concepto (design, decisión 8). Verificar: tests unitarios de un concepto con dos tests, al que le faltan dos tipos distintos de `test`, y de uno ya completo, al que no le falta nada.
- [ ] 5.2 La petición por apartado, con lo que falta, y su esquema, que solo devuelve actividades nuevas. Verificar: un test con un `Model` falso; un apartado completo no llama al modelo.
- [ ] 5.3 Citas, tipos distintos contando los que ya tiene el concepto, verificación de las nuevas y reintento. Verificar: tests de una actividad nueva que repite un tipo existente, que se descarta, y de una rechazada dos veces, que queda en `draft`.
- [ ] 5.4 Escribir las actividades nuevas al final de cada concepto, con el siguiente índice libre de su tipo, en dos fases y con reanudación. Verificar: un test que compara byte a byte las lecciones, las definiciones y las actividades que ya existían.

## 6. CLI, informe y documentación

- [ ] 6.1 `cli.ts`: `--add-activities`, `--sections`, `--fresh`, la ayuda en español y los errores de credenciales. Verificar: `bun run ingest --help` y tests de la CLI.
- [ ] 6.2 Informe: la tabla de coste por modelo, los apartados que faltan y el comando para retomar. Verificar: tests de `formatReport` con una ejecución completa, una parada y una de `--add-activities`.
- [ ] 6.3 Documentación:
  - `AGENTS.md`, sección «Ingesta de una unidad»: credenciales de la API, Markdown, retomar, añadir actividades y coste;
  - `scripts/ingest/.env.example`, con las variables `ITER_MODEL_*`.

  Verificar: `check:dev` en verde.

## 7. Medida y entrega

- [ ] 7.1 Comprobaciones en local: lint, typecheck, test, check:dev, check:ci, check:audit y `openspec validate ingest-api --strict`. Verificar: todo en verde.
- [ ] 7.2 Con las credenciales del responsable, y con su visto bueno antes de cada paso que gaste:
  - convertir el PDF de la unidad 1 y revisar el Markdown;
  - medir `--add-activities --sections 1.1`.

  Anotar aquí el umbral de la comprobación, el coste real y el esfuerzo elegido. Verificar: el informe de la medida.
- [ ] 7.3 PR con el informe de la medida y «CI» en verde. La fusión la hace el responsable, o el agente con su permiso expreso para esta PR.

## Workflow follow-up

- Tras fusionar: archivar como primer commit de la rama siguiente.
- Completar la unidad 1 con `--add-activities` en una PR de contenido, con el visto bueno del responsable sobre el coste medido.
