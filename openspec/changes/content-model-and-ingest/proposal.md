# Proposal

## Why

Iter ya tiene plataforma (cuentas, CI, despliegue), pero no tiene nada que enseñar. Antes del lector y de las actividades hace falta el contenido: un modelo con el que guardarlo, una forma de generarlo a partir del material del curso y una forma de revisarlo y publicarlo sin que nada sin verificar llegue a nadie. Es el segundo de los cambios en que se partió Iter; el lector, el primer tipo de actividad en pantalla y el progreso llegan en el siguiente.

## What Changes

- Modelo de contenido: curso > módulo > unidad > apartado (los apartados pueden tener subapartados, como en el material: 2.1.1). Cada apartado lleva su texto de lección, reescrito. La pieza central es el **concepto**, una idea atómica con su definición; las actividades cuelgan de los conceptos.
- Trazabilidad: todo apartado, concepto y actividad guarda de qué fragmento del material sale (archivo, página y un hash de la cita). El texto original no se guarda nunca en el repo.
- Flujo de revisión: borrador, revisado, publicado. Solo lo publicado llega a la base de datos.
- Tipos de actividad como módulos independientes con un contrato común: esquema, instrucciones de generación, validación y rúbrica de verificación. Este cambio trae un solo tipo, **test** (pregunta con opciones y una o varias correctas). El renderizado llega con el lector.
- Contenido como código: archivos Markdown con frontmatter (uno por apartado) y YAML (uno por concepto, con sus actividades) en el repo, validados en el CI.
- Pipeline local de ingesta con Claude Code en modo headless (`claude -p`, con Opus):
  - lee el PDF de la unidad desde una carpeta local que no entra en el repo;
  - genera los apartados, los conceptos y los tests como borrador;
  - un verificador con el contexto limpio, que solo ve el material, lo generado y la rúbrica, los marca revisados o rechazados;
  - un rechazo se regenera una vez con los motivos; si vuelve a fallar, se queda en borrador con sus motivos.
- Ingesta incremental: añadir una unidad o un módulo no regenera ni vuelve a verificar lo que ya existe.
- Carga idempotente en la base de datos durante el build de Vercel, tras las migraciones: fusionar la PR es publicar.
- Primer contenido: la unidad 1 del módulo Contexto de la Intervención Social (La dinámica social).
- La regla de fusión de `standards-compliance` se alinea con AGT-007: un agente puede fusionar con permiso expreso de la persona responsable para esa PR.

## Capabilities

### New Capabilities

- `course-content`: qué es el contenido de Iter y cómo llega a la base de datos. Jerarquía, conceptos, referencias al origen, estados de revisión, formato de los archivos, su validación en el CI y la carga de lo publicado.
- `activity-types`: el contrato que cumple cada tipo de actividad y el primer tipo, test.
- `content-ingest`: cómo se genera y se verifica el contenido a partir del material del curso. Material solo en local, generación, verificación con contexto limpio, reintento, ingesta incremental.

### Modified Capabilities

- `standards-compliance`: el requisito «Todo entra por PR con la puerta en verde» deja de prohibir que un agente fusione y pasa a permitirlo con permiso expreso para esa PR, como dice AGT-007.

## Impact

- **Código nuevo:**
  - `packages/content`: el modelo, los esquemas y los tipos de actividad. Lo comparten la app, el pipeline y la carga.
  - `scripts/ingest`: el pipeline local.
  - `content/`: el contenido generado.
  - En `apps/web`, el paso de carga en el build y las tablas nuevas de Prisma, con su migración.
- **Dependencias:** un parser de frontmatter y YAML, y una librería para extraer el texto del PDF, que se usa para comprobar las citas. Cada una se revisa antes de instalarla (AGT-011).
- **Herramientas locales:** el pipeline necesita Claude Code instalado y con sesión iniciada en la máquina del responsable. El CI no lo usa nunca.
- **Licencia:** el material original no entra en el repo, que es público. El contenido generado sí entra y queda publicado, aunque sea texto reescrito con citas solo por hash. Confirmar la licencia del material sigue siendo condición para abrir la app a todo el mundo, no para este cambio.
- **Fuera de este cambio:**
  - el lector y cualquier interfaz;
  - el progreso;
  - los demás tipos de actividad;
  - la repetición espaciada;
  - las imágenes;
  - las unidades 2 a 5 y el módulo Inserción Sociolaboral, que llegarán como cambios de solo contenido.
