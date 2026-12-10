# Design

## Context

- **La ingesta de hoy** sigue las decisiones 6 y 7 de `content-model-and-ingest`. Cada llamada es un `claude -p` con Opus que lee el PDF con Read. Todo queda en memoria hasta el final y entonces se escribe la unidad.
- **Lo que ya existe y se aprovecha:**
  - `unpdf` extrae el texto de cada página (`pdf.ts`), que hoy solo sirve para comprobar las citas;
  - toda llamada pasa por `Model`, una función que recibe un prompt y un esquema y devuelve JSON. Los tests usan una falsa.
- **Medida de la unidad 1:**
  - un PDF de 3 MB con 31 páginas;
  - unos 83.000 caracteres de texto, unos 24.000 tokens;
  - 22 apartados, 107 conceptos y 213 tests, sin otros tipos de actividad.
- **Créditos:** el responsable tiene 100 $ al mes en una organización de Claude Console, vinculada a su plan Max.

## Goals / Non-Goals

**Goals:**

- Leer el PDF una sola vez por unidad y pasar después su texto, con caché, a cada llamada.
- Que ninguna ejecución pierda lo que ya pagó.
- Que una unidad incompleta no llegue nunca al repo.
- Añadir los tipos nuevos a la unidad 1 sin rehacerla.
- Saber cuánto cuesta cada ejecución.

**Non-Goals:**

- Cambiar las rúbricas, los tipos de actividad o el formato del contenido.
- Cambiar la verificación con contexto limpio o el reintento único.
- Usar la API de lotes: corta la caché entre llamadas y retrasa la respuesta, y el ahorro no compensa a esta escala.
- Ejecutar la ingesta en la CI o en la nube. El material sigue solo en la máquina del responsable.

## Decisions

### 1. El Markdown del material

- **Lo convierte Sonnet 5.5 en una sola llamada:**
  - le llega el PDF como documento;
  - devuelve el Markdown página a página, en salida estructurada `{ pages: [{ page, markdown }] }`;
  - se pide transcribir sin resumir, conservar títulos, listas y tablas, y quitar las cabeceras y los pies que se repiten en cada página.
- **Se comprueba contra `unpdf`, página a página.** Las dos versiones se normalizan como las citas, y además se quita la sintaxis de Markdown.
  - **Sin texto inventado:** cada palabra del Markdown tiene que estar en la página del PDF.
  - **Sin texto perdido:** al menos el 95 % de las palabras de la página tiene que estar en el Markdown. El margen cubre las cabeceras y los pies quitados.
  - Si una página falla, no se usa la conversión y el error dice qué páginas fallan. El umbral se ajusta con la unidad 1.
- **Dónde se guarda:** junto al PDF, como `<nombre del PDF sin extensión>.md`.
  - Lleva un comentario inicial con el SHA-256 del PDF y el modelo que lo convirtió.
  - Se reutiliza solo si el SHA-256 coincide.
  - Cada página va precedida de `<!-- página N -->`, con N contado desde la primera página del archivo, igual que ahora.
- **Las citas se siguen comprobando contra `unpdf`,** que es la fuente. El modelo cita del Markdown y, como el texto es el mismo una vez normalizado, la cita aparece.
- **Alternativa descartada: usar solo el texto de `unpdf`.** Es gratis, pero pierde títulos, listas y tablas, y sin la estructura la generación y la estructura salen peor. El responsable prefiere el Markdown.

### 2. La API en lugar de `claude -p`

- **Con `@anthropic-ai/sdk`** (TypeScript). Se usa `messages.parse` con `output_config.format` y el esquema de zod que el pipeline ya tiene. El JSON que llega ya cumple el esquema, y aun así se valida.
- **Credenciales:**
  - las que resuelve el SDK: `ANTHROPIC_API_KEY`, o el perfil de `ant auth login`;
  - nunca se escriben en el repo ni en el informe;
  - antes de nada, una llamada barata comprueba que sirven, y si no, la ingesta termina sin gastar.
- **Sin herramientas:** ninguna petición lleva `tools`. El material va como texto en la petición y la respuesta es solo JSON (AGT-010). Es más estricto que hoy, que se permitía Read.
- **Pensamiento adaptativo** con esfuerzo `high` en la generación y la verificación, y `medium` en la conversión y la estructura. El esfuerzo se ajusta tras medir.
- **Streaming en todas las peticiones,** con `finalMessage()`, porque las respuestas largas superan el tiempo de espera de una petición sin streaming.
- **Reintentos:** los del SDK, que por defecto son 2, para los errores 429, 5xx y 529. Además se mantiene un reintento propio cuando la respuesta no pasa la validación propia.
- **`model.ts`** sigue siendo el único sitio que habla con un modelo:
  - `Model` recibe además la tarea y devuelve también el `usage`;
  - los tests siguen usando una función falsa (TST-004).

### 3. Caché del material

- **Toda petición de una ejecución empieza igual:** un `system` fijo con las reglas comunes y, después, el Markdown de la unidad entero, con `cache_control` en ese bloque. Lo que cambia, que es el apartado, la tarea o lo que se verifica, va después, en el mensaje del usuario.
- **El Markdown entero en cada llamada** sale más barato que recortar las páginas de cada apartado: con caché, leerlo cuesta 0,20 $ por millón de tokens, y recortarlo rompería la caché.
- **La caché es por modelo:** las llamadas de Opus comparten una entrada y las de Sonnet otra.
- **Llamadas en paralelo:** una entrada de caché solo se puede leer cuando su primera respuesta empieza a llegar. Por eso el primer apartado se lanza solo, y el resto, con la concurrencia de `--concurrency`, cuando ya ha empezado a responder.
- **La caché dura 5 minutos,** el tiempo por defecto. Las llamadas de una ejecución van seguidas, así que no hace falta la de una hora.

### 4. Modelo por tarea

| Tarea | Por defecto | Variable para cambiarlo |
| --- | --- | --- |
| Convertir a Markdown | `claude-sonnet-5-5` | `ITER_MODEL_CONVERT` |
| Estructura | `claude-sonnet-5-5` | `ITER_MODEL_STRUCTURE` |
| Generación y reintento | `claude-opus-5-5` | `ITER_MODEL_GENERATE` |
| Verificación | `claude-opus-5-5` | `ITER_MODEL_VERIFY` |

- **Las variables** van en `scripts/ingest/.env`, documentadas en `.env.example`. Los valores por defecto viven en el código.
- **Los precios por modelo** también viven en el código, para estimar el coste. Una ejecución con un modelo sin precio da el coste como desconocido, sin fallar.
- **`unit.yaml`:**
  - `generation.model` pasa a ser el modelo de generación;
  - `generation.claude_code` pasa a ser opcional, porque las unidades ya generadas lo tienen;
  - se añaden `generation.verifier` y `generation.sdk`, opcionales.

### 5. Ejecución que se retoma

- **Carpeta de trabajo:** `<ITER_SOURCES_DIR>/.iter-ingest/<id de la unidad>/`, fuera del repo. Guarda:
  - `run.json`: el modo, el SHA-256 del PDF y la versión del pipeline;
  - `structure.json`: la estructura de la unidad;
  - `sections/<número>.json`, uno por apartado, con todo lo generado y verificado.
- **Cada archivo se escribe al terminar su paso:** primero en un temporal y después se renombra, para que un corte a mitad no deje un JSON roto.
- **Al lanzar la ingesta:**
  - si existe una carpeta de trabajo con el mismo PDF, modo y versión del pipeline, se retoma;
  - si alguno de los tres cambia, se descarta, diciéndolo;
  - `--fresh` la descarta siempre.
- **Al terminar bien,** con la unidad escrita en el repo, se borra la carpeta de trabajo. El Markdown se conserva.

### 6. Parada ante errores de la API

- **Paran la ejecución:**
  - `authentication_error` (401);
  - `billing_error` (402);
  - `permission_error` (403);
  - un `rate_limit_error` que siga tras los reintentos del SDK.
- **Cómo para:** deja de lanzar llamadas, espera a las que están en marcha y guarda lo que terminen. Después escribe el informe con el motivo y el comando para retomar.
- **No paran la ejecución:** un error de validación de una respuesta o una cita que no aparece afectan solo a su elemento o a su apartado, como ahora.

### 7. Unidad completa o nada, en dos fases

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

### 8. Modo de añadir actividades

- **Se lanza con `--add-activities`,** sobre una unidad que ya existe. No necesita `--replace`.
- **Lee del repo** los apartados, los conceptos con sus definiciones y las actividades que ya tienen.
- **Para cada concepto calcula cuántas faltan** para llegar a tres tipos distintos, entre los registrados que no tiene. Con dos tests, faltan dos actividades de dos tipos distintos que no sean `test`.
- **Una llamada por apartado:**
  - recibe los conceptos con lo que falta a cada uno, y sus actividades actuales, para no repetirlas;
  - devuelve solo las actividades nuevas;
  - un apartado cuyos conceptos ya están completos no llama al modelo.
- **Las actividades nuevas** pasan por lo mismo que en una generación completa:
  - las citas;
  - los tipos distintos dentro del concepto, contando las que ya tiene;
  - la verificación de las nuevas, con la lección y el concepto como contexto;
  - el reintento.
- **Escritura:**
  - las actividades nuevas se añaden al final de la lista de cada concepto, con el siguiente índice libre de su tipo (`matching-1`…);
  - el estado de cada una es el que le dé el verificador, y el del concepto no cambia;
  - las lecciones, las definiciones y las actividades existentes no se tocan; un test lo comprueba byte a byte.
- **La escritura en dos fases y la reanudación** son las mismas que en una generación completa.

### 9. Coste en el informe

- **Cada respuesta trae su `usage`:**
  - `input_tokens`;
  - `cache_creation_input_tokens`;
  - `cache_read_input_tokens`;
  - `output_tokens`.
- **Se suma por modelo** y se multiplica por los precios del código:
  - escribir en caché vale 1,25 veces la entrada;
  - leerla, el precio de lectura de caché de cada modelo.
- **El informe** muestra una tabla por modelo y el total, «estimado, según los precios de la API».
- **Una ejecución retomada** suma lo que costaron sus partes anteriores, guardado en `run.json`.

### 10. Dependencia nueva

- **`@anthropic-ai/sdk`** se comprueba antes de instalarla (AGT-011): autoría, descargas, mantenimiento y auditoría.
  - Es el SDK oficial de Anthropic.
  - Se fija en su versión exacta, como el resto (VER-010).
- **Desaparece la dependencia de Claude Code,** y con ella la comprobación de `claude --version`.

## Risks / Trade-offs

- **[Sonnet cambia el texto al convertirlo]** → Lo detecta la comprobación página a página contra `unpdf`. Si falla, no se genera nada.
- **[El umbral del 95 % es demasiado laxo o demasiado estricto]** → Se ajusta con la unidad 1 y el resultado se anota en las tareas.
- **[Las tablas o el texto en columnas salen desordenados en `unpdf`]** → Solo afecta a la comprobación de las palabras perdidas, que no mira el orden.
- **[El coste real supera la estimación]** → Se mide primero con un apartado (`--sections 1.1`) y el informe da el coste exacto antes de lanzar más.
- **[Los precios del código quedan desfasados]** → El informe lo dice como estimación; la factura real está en la Console.
- **[La carpeta de trabajo de una versión anterior del pipeline]** → Se descarta, porque la versión forma parte de la clave.
- **[`claude_code` opcional deja de garantizar la traza de la versión]** → Sigue `generation.sdk`, y las unidades antiguas conservan su campo.

## Migration Plan

1. Implementar la ingesta nueva con sus tests, sin llamar a ningún modelo.
2. Con las credenciales del responsable:
   1. convertir el PDF de la unidad 1;
   2. revisar el Markdown;
   3. medir un apartado con `--add-activities --sections 1.1`;
   4. decidir si se sigue con la unidad entera.
3. Para volver atrás: revertir la PR. El contenido no cambia de formato, y el Markdown y la carpeta de trabajo están fuera del repo.

## Open Questions

- Si el esfuerzo `high` en la generación compensa frente a `medium`. Se decide con la medida del primer apartado.
