# Proposal

## Why

Regenerar la unidad 1 con los tipos nuevos gastó dos sesiones completas de Claude Max y no produjo nada que se pudiera publicar. Hubo tres causas:

- **Cada llamada relee el PDF.** Es una sesión de `claude -p` que arranca Claude Code entero y vuelve a leer un PDF de 3 MB con la herramienta Read, unas 45 veces por unidad.
- **Todo vive en memoria hasta el final.** Un error tira la ejecución entera: dos veces fue el límite de uso, y una vez, la carpeta de la unidad bloqueada al reemplazarla.
- **Se regenera lo que no cambia.** Para añadir tipos de actividad también se rehacían las lecciones y los conceptos.

La suscripción sigue siendo la forma más barata de generar: la API cobra por token, y a tarifa de lista dos asignaturas superarían los 100 $ al mes de créditos del responsable. Por eso no se cambia de dónde sale el modelo, sino cómo se usa.

## What Changes

- **El material, una vez y sin IA:**
  - `pdftotext` convierte el PDF de una unidad en un `.md` con una marca por página;
  - se guarda junto al PDF, en la carpeta del material y nunca en el repo;
  - es la única fuente de la verdad: las llamadas lo reciben como texto, las citas se comprueban contra él y ningún modelo lee el PDF.
- **Llamadas más ligeras con la suscripción:** `claude -p` sigue siendo el modo por defecto, pero sin herramientas y con un prompt de sistema propio y corto en lugar del de Claude Code.
- **La API como alternativa:** con `--api`, la ingesta usa la API de Anthropic con la API de lotes (la mitad de precio), caché de prompt y salida estructurada. Sirve para cuando la cuota de la suscripción esté gastada o haya prisa.
- **Modelo por tarea, configurable:** Sonnet 5.5 saca la estructura, genera, verifica y reintenta, tras medirlo contra Opus y Haiku con la unidad 1. Cada uno se cambia con una variable.
- **Nada se pierde:**
  - cada apartado terminado se guarda en disco, fuera del repo;
  - una ejecución cortada se retoma sin repetir lo hecho;
  - la ingesta para en cuanto llega al límite de uso de la suscripción, o en el primer error de saldo o de credenciales de la API.
- **No reemplazar una unidad incompleta:**
  - `--replace` no escribe una unidad a la que le falte un apartado;
  - la unidad anterior se mantiene hasta que la nueva esté escrita entera.
- **Añadir actividades:** un modo nuevo completa una unidad que ya existe con las actividades que le falten a cada concepto, sin tocar sus lecciones, conceptos ni actividades. Es lo que necesita la unidad 1 para tener los tipos nuevos.
- **Medir antes de gastar:** `--sections` genera solo los apartados que se pidan, sin escribir en el repo.
- **Consumo en el informe:** los tokens por modelo y su coste equivalente a tarifa de API, también en el modo de la suscripción, para poder comparar.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `content-ingest`:
  - **Material solo en local:** también cubre su Markdown y el trabajo a medias.
  - **Generación por unidad:** parte del Markdown comprobado.
  - **Material como dato:** la generación y la verificación ya no tienen ninguna herramienta.
  - **Informe de la ejecución:** añade los tokens y el coste equivalente.
  - **Requisitos nuevos:** el material convertido una vez, la reanudación, la parada por límite o por error, la unidad completa o nada, y el modo de añadir actividades.

## Impact

- **`scripts/ingest`:**
  - `model.ts` gana el modo de la API y aligera el de `claude -p`;
  - `material.ts` convierte el PDF con `pdftotext`, y `pdf.ts` comprueba las citas contra el material;
  - `pipeline.ts` gana la reanudación, la escritura en dos fases y el modo de añadir actividades;
  - `cli.ts` gana las opciones nuevas;
  - `prompts.ts` deja de pedir que se lea el PDF.
- **Dependencia nueva:** `@anthropic-ai/sdk`, solo para `--api`. Se comprueba antes de instalarla (AGT-011). `unpdf` sale.
- **Herramienta local nueva:** `pdftotext` (Poppler o Xpdf), en la máquina del responsable.
- **Documentación:**
  - `AGENTS.md`, sección «Ingesta de una unidad»;
  - `scripts/ingest/.env.example`;
  - el texto de ayuda de la ingesta.
- **Sin cambios** en la app, el formato del contenido ni la carga en el despliegue.
