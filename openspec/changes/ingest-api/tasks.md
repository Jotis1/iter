# Tasks

## 1. Base: modelos, consumo y la puerta `Model`

- [x] 1.1 Tabla de modelos por tarea con sus valores por defecto y las variables `ITER_MODEL_*`, y tabla de precios (design, decisión 5). Verificar: tests unitarios de los valores por defecto, de una variable que cambia un modelo y de un modelo sin precio.
- [x] 1.2 Suma del consumo por modelo y coste equivalente: escritura y lectura de caché, el TTL de una hora y la mitad para los lotes (design, decisión 11). Verificar: tests unitarios con consumos de ejemplo y con un modelo sin precio, que da el coste como desconocido.
- [x] 1.3 `Model` recibe la tarea y devuelve también el consumo. El prompt se monta siempre igual: el sistema propio, el Markdown y lo que cambia (design, decisión 2). Verificar: un test que construye dos peticiones distintas y comprueba que empiezan igual hasta el final del Markdown.

## 2. La suscripción

- [x] 2.1 Reescribir la llamada a `claude -p` (design, decisión 3):
  - `--system-prompt` propio;
  - `--tools ""`;
  - el modelo de la tarea;
  - el prompt por la entrada estándar;
  - una carpeta temporal vacía.

  Verificar: tests de los argumentos de cada tarea.
- [x] 2.2 Leer el consumo del JSON de `claude -p`, y darlo como desconocido si no viene. Verificar: tests con un JSON con `usage` y otro sin él.
- [x] 2.3 Detectar el límite de uso en el error de `claude -p` y sacar la hora a la que se repone. Verificar: tests con el texto real visto el 2026-12-10 («You've hit your 5-hour limit», seguido de la hora a la que se repone, «resets 9:50pm»), con otro error, que no cuenta como límite, y con dos fallos seguidos con el mismo error desconocido, que paran.
- [x] 2.4 Quitar de `prompts.ts` la petición «Léelo con la herramienta Read». Verificar: `grep` sin `Read` en los prompts de generación, verificación y estructura, y los tests en verde.

## 3. El Markdown del material

- [x] 3.1 La conversión con `pdftotext`, sin modelo, con las marcas de página y los títulos de los apartados numerados (design, decisión 1). Verificar: tests con un extractor falso y uno con el `pdftotext` real, que se salta si no está instalado.
- [x] 3.2 Las citas se comprueban contra el material, sin el `#` de los títulos. Verificar: tests de una cita entre líneas, de una que cruza un título y de una en otra página.
- [x] 3.3 Guardar el material junto al PDF, con el SHA-256 y las marcas de página, y reutilizarlo solo si el SHA-256 coincide y lo hizo `pdftotext`. Verificar: tests de «Primera vez», «Conversión reutilizada» (sin convertir otra vez), «PDF cambiado» y «PDF sin texto».
- [x] 3.4 Que la estructura, la generación y la verificación reciban el Markdown en lugar del PDF. Verificar: los tests del pipeline en verde, con el Markdown en las peticiones del `Model` falso.

## 4. Retomar, parar y escribir

- [x] 4.1 Carpeta de trabajo en `<ITER_SOURCES_DIR>/.iter-ingest/<unidad>/`, con `run.json`, `structure.json` y un archivo por apartado escrito de forma atómica (design, decisión 6). Verificar: un test de «Ejecución cortada», que solo llama al modelo para los apartados que faltan, y otro de «Derivados fuera del repo».
- [x] 4.2 Descartar la carpeta de trabajo si cambian el PDF, el modo o la versión del pipeline, y con `--fresh`; conservarla al pasar de la suscripción a la API. Verificar: tests de cada caso.
- [x] 4.3 Parar en el primer error que para y dejar el informe con el motivo, la hora a la que se repone y cómo retomar (design, decisión 7). Verificar: un test con un `Model` falso que da el límite en el tercer apartado, no hace más llamadas y guarda los dos primeros.
- [x] 4.4 Escritura en dos fases: la carpeta nueva, la validación, los renombrados, la vuelta atrás y el borrado de la anterior (design, decisión 8). Verificar: tests de «Apartados que faltan» (el repo no cambia), de «Sustitución que falla» (la unidad anterior queda igual) y de un borrado de la anterior que falla, con el aviso en el informe.
- [x] 4.5 `--sections <números>` (design, decisión 10). Verificar: un test que pide `1.1`, solo genera ese apartado, no escribe en el repo y otro lanzamiento completo lo reutiliza.
- [x] 4.6 `unit.yaml`:
  - `claude_code` pasa a ser opcional en `packages/content`;
  - se añaden `verifier` y `sdk`, opcionales;
  - la ingesta los rellena según el modo.

  Verificar: tests de `packages/content` con una unidad antigua y una nueva, y `bun run test` en verde.

## 5. Añadir actividades

- [x] 5.1 Leer del repo una unidad que existe, con sus apartados, conceptos y actividades, y calcular lo que falta a cada concepto (design, decisión 9). Verificar: tests unitarios de un concepto con dos tests, al que le faltan dos tipos distintos de `test`, y de uno ya completo, al que no le falta nada.
- [x] 5.2 La petición por apartado, con lo que falta, y su esquema, que solo devuelve actividades nuevas. Verificar: un test con un `Model` falso; un apartado completo no llama al modelo.
- [x] 5.3 Citas, tipos distintos contando los que ya tiene el concepto, verificación de las nuevas y reintento. Verificar: tests de una actividad nueva que repite un tipo existente, que se descarta, y de una rechazada dos veces, que queda en `draft`.
- [x] 5.4 Escribir las actividades nuevas al final de cada concepto, con el siguiente índice libre de su tipo, en dos fases y con reanudación. Verificar: un test que compara byte a byte las lecciones, las definiciones y las actividades que ya existían.

## 6. La API

- [x] 6.1 Comprobar `@anthropic-ai/sdk` (AGT-011: autoría, descargas, mantenimiento, auditoría) e instalarlo en `scripts/ingest` con versión exacta (design, decisión 12). Verificar: `check:audit` y `check:dev` en verde.
- [x] 6.2 Las peticiones de la API (design, decisión 4):
  - salida estructurada;
  - pensamiento adaptativo con esfuerzo por tarea;
  - sin `tools`;
  - el material con `cache_control` y TTL de una hora.

  Verificar: un test que construye la petición sin enviarla.
- [x] 6.3 Las fases en lotes, con el id de cada lote guardado en `batches.json`, junto a `run.json`, y la recogida de resultados al retomar. Verificar: tests con un cliente falso de lotes: una ejecución completa y una cortada con un lote en curso, que lo recoge sin volver a enviarlo.
- [x] 6.4 Credenciales y errores que paran (401, 402 y 403) con las clases del SDK; una negativa cuenta como fallo del elemento. Verificar: tests de cada error y de una negativa.

## 7. CLI, informe y documentación

- [x] 7.1 `cli.ts`: `--api`, `--add-activities`, `--sections` y `--fresh`, con la ayuda en español. Verificar: `bun run ingest --help` y tests de la CLI.
- [x] 7.2 Informe: la tabla de consumo por modelo con el coste equivalente, los apartados que faltan y el comando para retomar. Verificar: tests de `formatReport` con una ejecución completa, una parada por el límite y una de `--add-activities`.
- [x] 7.3 Documentación:
  - `AGENTS.md`, sección «Ingesta de una unidad»: los dos modos, el Markdown, retomar, añadir actividades y el consumo;
  - `scripts/ingest/.env.example`, con las variables `ITER_MODEL_*`.

  Verificar: `check:dev` en verde.

## 8. Medida y entrega

- [x] 8.1 Comprobaciones en local: lint, typecheck, test, check:dev, check:ci, check:audit y `openspec validate ingest-api --strict`. Verificar: todo en verde.
- [ ] 8.2 Con la suscripción del responsable, y con su visto bueno antes de cada paso:
  - convertir el PDF de la unidad 1 y revisar el Markdown;
  - medir `--add-activities --sections 1.1`.

  Anotar aquí el umbral de la comprobación y el consumo real. Verificar: el informe de la medida.

  Medida de la conversión con Sonnet (2026-12-10): 31 páginas en 4 llamadas, 1 minuto, unos 1,21 $ a precios de la API. Se descartó: `pdftotext` da las mismas palabras sin modelo (design, decisión 1).

  Medida de `--add-activities --sections 1.1` (5 conceptos, 10 actividades que añadir), con la suscripción:

  | Generación + verificación | Aprobadas | Descartadas | Coste equivalente | Tiempo |
  | --- | --- | --- | --- | --- |
  | Opus + Opus (material de unpdf) | 7 | 3 | 1,59 $ | 3 min 22 s |
  | Sonnet + Sonnet (material de unpdf) | 5 | 5 | 0,64 $ | 1 min 59 s |
  | Sonnet + Haiku (material de pdftotext) | 10 | 0 | 0,32 $ | 1 min 57 s |
  | Sonnet + Sonnet (material de pdftotext) | 8 | 0 | 0,91 $ | 3 min 9 s |
  | Sonnet + Sonnet (material en el prompt de sistema) | 9 | 0 | 0,47 $ | 1 min 56 s |

  Con el material en el mensaje, cada llamada escribía unos 37.000 tokens en caché y casi no leía nada de la anterior. Con el material en el prompt de sistema, las llamadas con el mismo esquema lo leen de la caché.
- [ ] 8.3 PR con el informe de la medida y «CI» en verde. La fusión la hace el responsable, o el agente con su permiso expreso para esta PR.

## Workflow follow-up

- Tras fusionar: archivar como primer commit de la rama siguiente.
- Completar la unidad 1 con `--add-activities` en una PR de contenido, cuando el responsable lo decida.
