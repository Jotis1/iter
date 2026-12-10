# Proposal

## Why

Regenerar la unidad 1 con los tipos nuevos gastó dos sesiones completas de Claude Max y no produjo nada que se pudiera publicar. Hubo tres causas:

- **Cada llamada relee el PDF.** Es una sesión de `claude -p` que lee de nuevo un PDF de 3 MB con la herramienta Read, unas 45 veces por unidad.
- **Todo vive en memoria hasta el final.** Un error tira la ejecución entera: dos veces fue el límite de uso, y una vez, la carpeta de la unidad bloqueada al reemplazarla.
- **Se regenera lo que no cambia.** Para añadir tipos de actividad también se rehacían las lecciones y los conceptos.

El responsable tiene 100 $ al mes de créditos de API con Max. Con la API, la caché de prompt y la salida estructurada, una unidad cuesta unos dólares y no consume la cuota de la suscripción.

## What Changes

- **El material, una vez a Markdown:**
  - el PDF de una unidad se convierte en un Markdown con una marca «Página N» por página;
  - se comprueba página a página contra el texto que se extrae en local;
  - se guarda junto al PDF, en la carpeta del material y nunca en el repo;
  - las llamadas siguientes lo reciben a él, no el PDF.
- **BREAKING: la API de Anthropic en lugar de `claude -p`:**
  - la ingesta llama a la API con el SDK de TypeScript y la salida estructurada;
  - el Markdown de la unidad va al principio de cada llamada, con caché de prompt;
  - ya no hace falta Claude Code; hacen falta credenciales de la API, con `ant auth login` o `ANTHROPIC_API_KEY`.
- **Modelo por tarea, configurable:** Sonnet 5.5 convierte el PDF y saca la estructura; Opus 5.5 genera, verifica y reintenta.
- **Nada se pierde:**
  - cada apartado terminado se guarda en disco, fuera del repo;
  - una ejecución cortada se retoma sin repetir lo hecho;
  - la ingesta para en el primer error de saldo, de límite o de credenciales.
- **No reemplazar una unidad incompleta:**
  - `--replace` no escribe una unidad a la que le falte un apartado;
  - la unidad anterior se mantiene hasta que la nueva esté escrita entera.
- **Añadir actividades:** un modo nuevo completa una unidad que ya existe con las actividades que le falten a cada concepto, sin tocar sus lecciones, conceptos ni actividades. Es lo que necesita la unidad 1 para tener los tipos nuevos.
- **Coste en el informe:** el informe dice los tokens y el coste de la ejecución, por modelo.
- **Medir antes de gastar:** `--sections` genera solo los apartados que se pidan, sin escribir en el repo.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `content-ingest`:
  - **Material solo en local:** también cubre su Markdown.
  - **Generación por unidad:** parte del Markdown comprobado.
  - **Material como dato:** pasa de «solo la herramienta Read» a «sin herramientas».
  - **Informe de la ejecución:** añade el coste.
  - **Requisitos nuevos:** reanudación, parada ante errores de la API, unidad completa o nada, y el modo de añadir actividades.

## Impact

- **`scripts/ingest`:**
  - `model.ts` se reescribe para la API;
  - `pdf.ts` gana la conversión a Markdown y su comprobación;
  - `pipeline.ts` gana la reanudación, la escritura en dos fases y el modo de añadir actividades;
  - `cli.ts` gana las opciones nuevas;
  - `prompts.ts` deja de pedir que se lea el PDF.
- **Dependencia nueva:** `@anthropic-ai/sdk`, que se comprueba antes de instalarla (AGT-011).
- **Documentación:**
  - `AGENTS.md`, sección «Ingesta de una unidad»;
  - `scripts/ingest/.env.example`;
  - el texto de ayuda de la ingesta.
- **Sin cambios** en la app, el formato del contenido ni la carga en el despliegue.
- **Coste:**
  - unos 8–10 $ por unidad entera y unos 3–4 $ por añadir actividades, según la estimación;
  - se mide primero con un apartado.
