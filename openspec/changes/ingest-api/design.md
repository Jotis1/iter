# Design

## Context

- **La ingesta de hoy** sigue las decisiones 6 y 7 de `content-model-and-ingest`:
  - cada llamada es un `claude -p` con Opus, con el prompt de sistema de Claude Code y la herramienta Read, que lee el PDF de una carpeta temporal;
  - todo queda en memoria hasta el final y entonces se escribe la unidad.
- **Lo que ya existe y se aprovecha:**
  - `pdf.ts` comprueba cada cita contra el texto de su página;
  - toda llamada pasa por `Model`, una función que recibe un prompt y un esquema y devuelve JSON. Los tests usan una falsa.
- **Medida de la unidad 1:**
  - un PDF de 3 MB con 31 páginas;
  - unos 83.000 caracteres de texto, unos 24.000 tokens;
  - 22 apartados, 107 conceptos y 213 tests, sin otros tipos de actividad.
- **Dónde sale más barato:**
  - el responsable tiene Claude Max, con límites de uso cada 5 horas y por semana que comparte con otra persona;
  - tiene además 100 $ al mes de créditos de API;
  - a tarifa de API, una unidad entera se estima en unos 8-10 $, así que la suscripción es la vía barata y la API es la de reserva.
- **`claude -p` acepta `--tools ""`,** que deja la sesión sin herramientas, y `--system-prompt`, que sustituye el prompt de sistema de Claude Code.

## Goals / Non-Goals

**Goals:**

- Leer el PDF una sola vez por unidad y pasar después su texto a cada llamada.
- Que cada llamada gaste lo mínimo: sin el prompt de sistema de Claude Code ni sus herramientas.
- Que ninguna ejecución pierda lo hecho, y que el límite de uso solo la pause.
- Que una unidad incompleta no llegue nunca al repo.
- Añadir los tipos nuevos a la unidad 1 sin rehacerla.
- Saber cuánto consume cada ejecución.

**Non-Goals:**

- Cambiar las rúbricas, los tipos de actividad o el formato del contenido.
- Cambiar la verificación con contexto limpio o el reintento único.
- Ejecutar la ingesta en la CI o en la nube. El material sigue solo en la máquina del responsable.
- Repartir la cuota con otros usuarios de la suscripción. Lo cubre la reanudación: se lanza cuando no estorbe y se sigue después.

## Decisions

### 1. El material, convertido sin IA

- **Lo convierte `pdftotext`** (Poppler o Xpdf), una vez por PDF, sin ningún modelo. Los PDFs del curso son casi todo texto.
- **Por qué `pdftotext` y no `unpdf`:** en la unidad 1, `unpdf` perdía 66 palabras, los términos que el material destaca, como «adaptación» o «instinto gregario». Las citas con esos términos se descartaban aunque fueran literales. `pdftotext` los extrae todos: en las 31 páginas da exactamente las mismas palabras que una transcripción hecha con Sonnet mirando cada página.
- **Por qué no `markitdown`:** necesita Python y, para los PDFs, también se limita a extraer el texto.
- **Alternativa descartada: convertir con Sonnet.** Costó 1,21 $ en la unidad 1 y no da más texto que `pdftotext`.
- **El formato:**
  - cada página va precedida de `<!-- página N -->`, con N contado desde la primera página del archivo;
  - las líneas que empiezan un apartado numerado («1.1.- Socialización y Ciclo Vital.») llevan `#`, para que se vea la estructura. Hace falta el guion: sin él, cualquier lista numerada se convertiría en título.
- **Dónde se guarda:** junto al PDF, como `<nombre del PDF sin extensión>.md`.
  - Lleva un comentario inicial con el SHA-256 del PDF y la versión de `pdftotext`.
  - Se reutiliza solo si el SHA-256 coincide y lo hizo `pdftotext`; uno hecho por un modelo se convierte otra vez.
- **Es la única fuente de la verdad.** La estructura, la generación, la verificación y la comprobación de las citas lo usan; ningún modelo lee el PDF. Para comparar una cita, se quita el `#` de los títulos, que no está en el PDF.
- **Sin `pdftotext` instalado,** la ingesta para y dice cómo instalarlo. Los tests usan un extractor falso, salvo uno que se salta si no está instalado.
- **Un PDF sin texto** (escaneado) para la ingesta: necesitaría OCR, que queda fuera de este cambio.

### 2. Dos formas de llamar al modelo

- **`Model` sigue siendo la única puerta:**
  - recibe la tarea, el prompt y el esquema;
  - devuelve el JSON y el consumo de la llamada;
  - hay dos implementaciones, la de la suscripción y la de la API, y los tests usan una falsa (TST-004).
- **Toda llamada se construye igual:**
  - un prompt de sistema propio y corto, con las reglas comunes y el aviso de que el material es dato (AGT-010);
  - el Markdown entero de la unidad;
  - lo que cambia, que es la tarea, el apartado o lo que se verifica, va al final.

  Así el principio de todas las peticiones es idéntico, por si el servicio reutiliza ese prefijo.

### 3. La suscripción, por defecto

- **Cada llamada es `claude -p` con:**
  - `--system-prompt-file`, con el prompt propio y, detrás, el material, en lugar del prompt de Claude Code. Va en un archivo porque el material no cabe en la línea de órdenes;
  - `--tools ""`, sin herramientas;
  - `--model`, el de la tarea;
  - `--output-format json` y `--json-schema`;
  - `--no-session-persistence` y `--strict-mcp-config`, sin servidores MCP ni ajustes del usuario, como ahora.
- **El mensaje es solo la tarea,** por la entrada estándar.
- **Por qué el material va en el prompt de sistema:** la caché de prompt trabaja por bloques enteros. Medido con Haiku y la unidad 1: con el material y la tarea en el mismo mensaje, cambiar la tarea solo reutilizaba 934 tokens; con el material en el prompt de sistema, 32.394. Un esquema distinto sigue rompiendo la caché, porque va delante, pero en una ejecución hay pocos (generación, verificación y uno por tipo de reintento): cada uno se escribe una vez.
- **Cada llamada** se ejecuta en una carpeta temporal vacía, para que no haya nada que leer a su alrededor.
- **El consumo** se lee del JSON que devuelve `claude -p`: el `usage` y, si lo trae, el coste. Si no lo trae, el informe lo da como desconocido.
- **El límite de uso:**
  - se detecta por el mensaje de error de `claude -p`, que dice que se ha llegado al límite y cuándo se repone;
  - el patrón vive en una función con sus tests, para cambiarlo en un solo sitio si Claude Code cambia el texto.
- **Concurrencia:** `--concurrency`, que por defecto es 2, como ahora.

### 4. La API, con `--api`

- **Con `@anthropic-ai/sdk`** (TypeScript) y la API de lotes (Message Batches), que cobra la mitad. La ingesta no tiene prisa: un lote puede tardar, y la reanudación cubre que se corte mientras tanto.
- **Por fases, un lote cada una:**
  1. estructura;
  2. generación de todos los apartados que falten;
  3. verificación;
  4. reintentos;
  5. segunda verificación.
- **El id de cada lote** se guarda en la carpeta de trabajo. Si la ejecución se corta, al retomarla se recogen sus resultados en lugar de enviarlo otra vez. Los resultados de un lote están disponibles 29 días.
- **Cada petición del lote:**
  - salida estructurada con `output_config.format` y el esquema de zod que el pipeline ya tiene; aun así, se valida;
  - pensamiento adaptativo, con esfuerzo `high` para generar y verificar, y `medium` para convertir y sacar la estructura;
  - el bloque del Markdown con `cache_control` y TTL de una hora, porque un lote puede tardar más de cinco minutos.
- **Lo que no se garantiza:** la caché ayuda dentro de un lote, pero no se garantiza que acierte, y el coste estimado no cuenta con que acierte.
- **Las negativas** (`stop_reason: "refusal"`) cuentan como un fallo del elemento, igual que una respuesta que no pasa la validación. Los lotes no admiten el parámetro `fallbacks`.
- **Credenciales:**
  - las que resuelve el SDK: `ANTHROPIC_API_KEY`, o el perfil de `ant auth login`;
  - nunca se escriben en el repo ni en el informe;
  - antes de enviar nada, una llamada barata comprueba que sirven, y si no, la ingesta termina sin gastar.
- **Paran la ejecución:** `authentication_error` (401), `billing_error` (402) y `permission_error` (403).

### 5. Modelo por tarea

| Tarea | Por defecto | Variable para cambiarlo |
| --- | --- | --- |
| Estructura | `claude-sonnet-5-5` | `ITER_MODEL_STRUCTURE` |
| Generación y reintento | `claude-sonnet-5-5` | `ITER_MODEL_GENERATE` |
| Verificación | `claude-sonnet-5-5` | `ITER_MODEL_VERIFY` |

- **Por qué Sonnet en todo:** en el apartado 1.1 de la unidad 1, Sonnet generó actividades tan buenas como Opus por algo más de la mitad del coste. Para verificar, Haiku costaba un tercio, pero aprobó un distractor que no encajaba y que Sonnet rechazó; el verificador decide qué se publica, así que verifica Sonnet. Las medidas están en las tareas (8.2).

- **Sirven en los dos modos.** Por ejemplo, `ITER_MODEL_GENERATE=claude-opus-5-5` genera con Opus 5.5.
- **Las variables** van en `scripts/ingest/.env`, documentadas en `.env.example`. Los valores por defecto viven en el código.
- **Los precios por modelo** también viven en el código, para el coste equivalente. Con un modelo sin precio, el coste sale como desconocido, sin fallar.
- **`unit.yaml`:**
  - `generation.model` pasa a ser el modelo de generación;
  - `generation.claude_code` pasa a ser opcional: se rellena con la suscripción y no con la API;
  - se añaden `generation.verifier` y `generation.sdk`, opcionales.

### 6. Ejecución que se retoma

- **Carpeta de trabajo:** `<ITER_SOURCES_DIR>/.iter-ingest/<id de la unidad>/`, fuera del repo. Guarda:
  - `run.json`: el modo, el SHA-256 del PDF, la versión del pipeline y el consumo acumulado;
  - `batches.json`, solo con la API: los lotes enviados y aún sin recoger, con el hash de cada petición. Va aparte porque lo escribe el modelo de la API, no el pipeline;
  - `structure.json`: la estructura de la unidad;
  - `sections/<número>.json`, uno por apartado, con todo lo generado y verificado.
- **Cada archivo se escribe al terminar su paso:** primero en un temporal y después se renombra, para que un corte a mitad no deje un JSON roto.
- **Al lanzar la ingesta:**
  - si existe una carpeta de trabajo con el mismo PDF, modo y versión del pipeline, se retoma;
  - si alguno de los tres cambia, se descarta, diciéndolo;
  - `--fresh` la descarta siempre.
- **Pasar de un modo de llamada a otro,** de la suscripción a la API o al revés, no descarta lo hecho: los apartados son los mismos.
- **Al terminar bien,** con la unidad escrita en el repo, se borra la carpeta de trabajo. El Markdown se conserva.

### 7. Parada

- **Cómo para:** al primer error que para la ejecución, ya sea el límite de la suscripción o los 401, 402 y 403 de la API, deja de lanzar llamadas, espera a las que están en marcha y guarda lo que terminen.
- **Después** escribe el informe con el motivo, cuándo se repone si se sabe y el comando para retomar.
- **No paran la ejecución:** un error de validación de una respuesta o una cita que no aparece afectan solo a su elemento o a su apartado, como ahora.

### 8. Unidad completa o nada, en dos fases

- **Solo se escribe en el repo** si hay estructura y todos los apartados están en la carpeta de trabajo. Si falta alguno, el informe dice cuáles y la unidad del repo no se toca.
- **La escritura:**
  1. Escribe la unidad nueva en una carpeta hermana, `.<carpeta de la unidad>.nueva`.
  2. La valida con `packages/content`, igual que la CI.
  3. Renombra la anterior a `.<carpeta>.anterior`.
  4. Renombra la nueva a su nombre definitivo.
  5. Borra la anterior.
- **Si falla el paso 3 o el 4,** se deshace lo renombrado y la unidad anterior queda como estaba.
- **Si falla el paso 5,** por ejemplo porque la carpeta está bloqueada, la unidad nueva ya está en su sitio. El informe dice qué carpeta borrar a mano.
- **Sin `--replace`,** la ingesta se niega antes de llamar a ningún modelo, como ahora.

### 9. Modo de añadir actividades

- **Se lanza con `--add-activities`,** sobre una unidad que ya existe. No necesita `--replace`.
- **Lee del repo** los apartados, los conceptos con sus definiciones y las actividades que ya tienen.
- **Para cada concepto calcula cuántas faltan** para llegar a tres tipos distintos, entre los registrados que no tiene. Con dos tests, faltan dos actividades de dos tipos distintos que no sean `test`.
- **Una llamada por apartado:**
  - recibe los conceptos con lo que falta a cada uno, y sus actividades actuales, para no repetirlas;
  - devuelve solo las actividades nuevas;
  - un apartado cuyos conceptos ya están completos no llama al modelo.
- **Las actividades nuevas** pasan por lo mismo que en una generación completa:
  - las citas;
  - los tipos distintos dentro del concepto, contando los que ya tiene;
  - la verificación de las nuevas, con la lección y el concepto como contexto;
  - el reintento.
- **Escritura:**
  - las actividades nuevas se añaden al final de la lista de cada concepto, con el siguiente índice libre de su tipo (`matching-1`…);
  - el estado de cada una es el que le dé el verificador, y el del concepto no cambia;
  - las lecciones, las definiciones y las actividades existentes no se tocan; un test lo comprueba byte a byte.
- **La escritura en dos fases y la reanudación** son las mismas que en una generación completa.

### 10. `--sections`

- **Genera solo los apartados que se le pidan,** por ejemplo `--sections 1.1`. No escribe en el repo: los deja en la carpeta de trabajo, y una ejecución completa posterior los reutiliza.
- **Sirve para medir el consumo** antes de lanzar una unidad entera.

### 11. Consumo en el informe

- **Se suma, por modelo:**
  - `input_tokens`;
  - `cache_creation_input_tokens`;
  - `cache_read_input_tokens`;
  - `output_tokens`.
- **El coste equivalente** se calcula con los precios de la API que hay en el código:
  - escribir en caché vale 1,25 veces la entrada, o 2 veces con el TTL de una hora;
  - leerla, el precio de lectura de caché de cada modelo;
  - con la API de lotes, la mitad.
- **Con la suscripción** es orientativo: sirve para comparar ejecuciones y modelos, no es lo que se paga.
- **Una ejecución retomada** suma lo de sus partes anteriores, guardado en `run.json`.

### 12. Dependencia nueva

- **`@anthropic-ai/sdk`, solo para `--api`:**
  - se comprueba antes de instalarla (AGT-011): autoría, descargas, mantenimiento y auditoría;
  - es el SDK oficial de Anthropic;
  - se fija en su versión exacta, como el resto (VER-010).

## Risks / Trade-offs

- **[Las tablas o el texto en columnas salen desordenados en `pdftotext`]** → El modelo los lee igual; una cita que cruce columnas puede descartarse, y el informe dice si la cita está en otra página o en ninguna.
- **[Otro PDF del curso no sigue la forma «1.1.- Título»]** → Solo se pierden los `#`; la estructura la saca el modelo del texto.
- **[Claude Code cambia el texto del error del límite]** → El patrón está en una sola función con sus tests. Si no lo reconoce, la llamada cuenta como un fallo normal, y tras dos fallos seguidos de apartados distintos con el mismo error, la ejecución para igualmente.
- **[`claude -p` no devuelve el consumo]** → El informe lo da como desconocido; el resto funciona igual.
- **[El coste de la API supera la estimación]** → Se mide primero con un apartado (`--sections 1.1`) y con el visto bueno del responsable.
- **[Los precios del código quedan desfasados]** → El informe lo dice como estimación; la factura real está en la Console.
- **[La carpeta de trabajo de una versión anterior del pipeline]** → Se descarta, porque la versión forma parte de la clave.

## Migration Plan

1. Implementar la ingesta nueva con sus tests, sin llamar a ningún modelo.
2. Con la suscripción del responsable y su visto bueno:
   1. convertir el PDF de la unidad 1;
   2. revisar el Markdown;
   3. medir `--add-activities --sections 1.1`;
   4. decidir si se sigue con la unidad entera.
3. El modo `--api` se prueba con un apartado solo si el responsable lo pide.
4. Para volver atrás: revertir la PR. El contenido no cambia de formato, y el Markdown y la carpeta de trabajo están fuera del repo.

## Open Questions

- Si el esfuerzo `high` en la generación compensa frente a `medium` con la API. Se decide si llega a usarse.
