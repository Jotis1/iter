# Design

## Context

- **Estado de partida:** el cambio `bootstrap-platform` dejó la app en `apps/web` con Next, Prisma 7 sobre Postgres (Neon en producción, con una rama por vista previa), la CI con su puerta «CI» y el despliegue en Vercel. El build de Vercel es `prisma migrate deploy && next build`. Vercel solo despliega si Turbo ve cambios en `me.jotis.iter.web`.
- **`packages/`:** existe en los workspaces, pero está vacío.
- **Repo público:** el repo es público desde el 9 de diciembre de 2026, para poder tener el ruleset en el plan gratuito.
- **Decisiones del responsable para este cambio** (ver proposal):
  - el material se queda solo en local;
  - el contenido generado va en el repo;
  - Claude Code en modo headless con Opus;
  - el PDF va entero al modelo;
  - solo texto, sin imágenes;
  - Markdown y YAML;
  - un reintento;
  - la carga se hace en el build de Vercel.
- **El material de la unidad 1:** `CIS_01_Contenidos_VI.pdf`, de 31 páginas.
  - Lleva cuatro apartados numerados con subapartados de hasta tres niveles (2.1.1).
  - Cada apartado trae casos prácticos (Juan y Pedro), recuadros «Para saber más» y «Debes conocer» con enlaces, y autoevaluaciones con su solución.
  - El índice de «Orientaciones» solo lista tres apartados, pero el PDF tiene cuatro. Manda el PDF.
- **Lectura del PDF:** la herramienta Read de Claude Code lee el PDF entero, con su texto y la imagen de cada página, sin pedir rangos de páginas.
- **LNG-005 alcanza al contenido:** la comprobación de normas de desarrollo aplica LNG-005 a todo `.md` y `.yaml` del repo. El contenido no puede llevar rayas ni puntos medios.

## Goals / Non-Goals

**Goals:**
- Un modelo de contenido en el que añadir un tipo de actividad, una unidad o un módulo sea añadir archivos, no tocar código existente.
- Un pipeline que el responsable lanza en local, unidad a unidad, y que deja una PR revisable.
- Que la CI y el despliegue no dependan nunca del material ni de un modelo.

**Non-Goals:**
- Rutas, páginas o componentes. Este cambio no añade interfaz.
- Medir la calidad del contenido más allá de la rúbrica y la revisión humana de la PR.
- Generar en paralelo varias unidades.
- Editar el contenido a mano con herramientas propias: se edita el archivo y pasa por PR como cualquier otro cambio.

## Decisions

### 1. Dónde vive cada cosa

| Ruta | Qué es |
| --- | --- |
| `packages/content` (`me.jotis.iter.content`) | El modelo: esquemas de zod, tipos, lectura y validación de la carpeta de contenido, normalización y hash de citas, y los tipos de actividad. Lo usan la app, la carga y el pipeline. |
| `packages/content/src/activities/<tipo>/` | Un tipo de actividad: esquema, instrucciones de generación, validación y rúbrica. Registrados en `src/activities/index.ts`. |
| `scripts/ingest` (`me.jotis.iter.ingest`) | El pipeline local: un workspace de herramienta, como permite STR-001. |
| `apps/web/content/` | El contenido generado, en archivos. |
| `apps/web/scripts/sync-content.ts` | La carga en la base de datos, que corre en el build. |

- **El contenido va en `apps/web/content/` y no en la raíz.** Vercel solo despliega si Turbo ve cambios en `me.jotis.iter.web`. Con el contenido en la raíz, una PR que solo añade una unidad no se desplegaría, y no se publicaría (INT-005).
- **Está fuera de `src/`** porque son datos, no código. STR-004 solo regula lo que va dentro de `src/`.
- **Alternativa descartada: un workspace solo de datos.** Funcionaría con Turbo, pero añade un paquete que no tiene código.
- **Los tipos de actividad son carpetas dentro de `packages/content`, no paquetes npm.** El brief pide que cada tipo sea «un paquete independiente», y lo que importa es que añadir uno no toque el resto: una carpeta con su contrato y una línea en el registro lo consigue (COD-014). Si un tipo llega a necesitar dependencias propias, se saca a su propio workspace sin cambiar el contrato.

### 2. Formato de los archivos

```
apps/web/content/
  integracion-social/
    course.yaml                     # id, título
    cis/
      module.yaml                   # id, siglas, título, orden
      01-la-dinamica-social/
        unit.yaml                   # id, número, título, material (nombre del PDF y su SHA-256), generación
        sections/
          1-analisis-de-los-procesos-del-desarrollo-evolutivo.md
          2-1-1-conformacion-social-de-la-conducta-ii.md
        concepts/
          socializacion.yaml        # concepto con sus actividades
```

- **Apartado:** Markdown con frontmatter. El frontmatter lleva `id`, `number`, `title`, `parent`, `status`, `source` y `review`. El cuerpo es el texto de la lección.
- **Concepto:** YAML con `id`, `section`, `name`, `definition`, `status`, `source`, `review` y `activities`. Cada actividad lleva `id`, `type`, `status`, `source`, `review` y `data`, cuyo esquema decide su tipo.
- **`source`:** `{ file, page, quote_sha256 }`. `file` es solo el nombre del PDF, nunca una ruta local.
- **`review`:** `{ verdict, reasons }`. Guarda el último veredicto, para que en la PR se vea por qué algo está en borrador.
- **En el archivo de unidad, `generation`:** modelo, fecha y versión del pipeline.
- **`material`:** guarda el SHA-256 del PDF. Así se sabe si el material ha cambiado desde que se generó.
- **Identificadores:** legibles y estables, construidos con la ruta: `cis-01`, `cis-01/2.1.1` y `cis-01/socializacion`. Las actividades llevan el del concepto y un sufijo, como `cis-01/socializacion/test-1`.
- **Esquemas estrictos:** un campo desconocido es un error. Así una cita en claro no puede colarse en otro campo.
- **Markdown sin HTML:** el texto de lección no admite HTML. La validación lo rechaza, y el lector futuro no tendrá que sanear nada (SEC-015).
- **Estados en archivo y en base de datos:**
  - En los archivos solo hay `draft` o `reviewed`.
  - `published` es el estado en la base de datos de lo que estaba en `reviewed` en `main`, tal como pide el requisito de publicación al fusionar.
  - No se escribe `published` en el repo: lo publica la fusión, no un campo que alguien pueda poner a mano.

### 3. Modelo en la base de datos

- **Tablas nuevas en Prisma:** `Course`, `Module`, `Unit`, `Section`, `Concept` y `Activity`.
  - Cada tabla lleva su `id` de texto, el de los archivos, y su orden.
  - Las columnas de origen son `sourceFile`, `sourcePage` y `sourceQuoteSha256`.
  - `contentHash` es el hash del registro normalizado.
  - `retiredAt` vale nulo mientras el registro sigue publicado.
- **`Activity`:** guarda `type` como texto y `data` como `Json`, validado por el esquema de su tipo antes de escribirse.
  - Una tabla por tipo obligaría a una migración por cada tipo nuevo, en contra del contrato de tipos.
- **Retirar en vez de borrar:**
  - Lo que deja de estar publicado se marca con `retiredAt`.
  - El progreso del cambio siguiente apuntará a conceptos y actividades. Borrarlos rompería ese historial; retirarlos lo conserva y oculta el contenido.
  - Si vuelve a publicarse, se limpia `retiredAt`.

### 4. Carga en el despliegue

- **El build queda así:** `prisma migrate deploy && next build && bun run scripts/sync-content.ts`.
- **Por qué la carga va al final:**
  - La base de datos solo cambia si el build ha salido bien.
  - Las páginas se renderizan en cada petición, por el nonce de la CSP, así que el build no lee contenido de la base de datos.
- **La carga ocurre en una sola transacción, en este orden:**
  1. Valida toda la carpeta con `packages/content`. Si algo falla, termina con error y no escribe nada.
  2. Calcula el `contentHash` de cada registro publicado.
  3. Hace upsert solo de lo que cambia.
  4. Marca `retiredAt` en lo que ya no está.
  - Dos cargas seguidas del mismo contenido no escriben nada.
- **En las vistas previas** se carga en la rama de Neon de la preview, así que se puede ver una unidad antes de fusionarla.
- **Alternativa descartada: una Action de GitHub tras la fusión.** Obligaría a guardar en GitHub la URL de la base de datos de producción. El responsable eligió el build.

### 5. Validación en la CI

- **Qué se comprueba:**
  - `packages/content` exporta la lectura y validación de la carpeta.
  - Un test de `apps/web` (Vitest) valida `apps/web/content/` entero.
  - Además de los esquemas, comprueba que los `id` son únicos, que existen los padres y los apartados referenciados, y que la numeración es coherente.
  - Un tipo no registrado es un error.
- **Cómo se ejecuta:**
  - Corre dentro de `turbo run test`, en el job de comprobaciones que ya existe.
  - `content/` no está en las rutas seguras de `ci-changes.ts`, así que tocar contenido siempre ejecuta los jobs de código.
  - La comprobación de LNG-005 ya cubre el contenido.

### 6. El pipeline

- **Cómo se lanza:**
  - Con `bun run ingest --course integracion-social --module cis --unit 1 --pdf "<nombre del PDF>"`.
  - La carpeta del material sale de `ITER_SOURCES_DIR`, en el `.env` local. Es una ruta, no un secreto, y va documentada en `.env.example`.
  - El pipeline resuelve la ruta real y se niega a seguir si cae dentro del repo.
- **Los pasos, en orden:**
  1. **Texto por página:** extrae con una librería de PDF el texto de cada página. Solo sirve para comprobar citas y nunca se escribe en disco.
  2. **Estructura:** una llamada que devuelve el árbol de apartados, con número, título y páginas.
  3. **Generación por apartado:** una llamada por apartado devuelve el texto de lección, los conceptos y, para cada concepto, sus tests. Cada elemento trae su cita y su página.
  4. **Citas:** normaliza la cita y la busca en el texto de su página. Si aparece, guarda su SHA-256; si no, descarta el elemento y lo apunta en el informe.
  5. **Verificación por apartado:** una llamada nueva, sin nada de la generación, recibe el PDF, los elementos del apartado y las rúbricas de sus tipos. Devuelve un veredicto por elemento. Se agrupa por apartado para no hacer una llamada por cada test; el verificador sigue teniendo el contexto limpio.
  6. **Reintento:** cada elemento rechazado se regenera una vez con los motivos y se verifica otra vez. Si vuelve a fallar, queda en `draft` con los motivos.
  7. **Escritura:** escribe los archivos, valida la carpeta con `packages/content` y muestra el informe.
- **Si la unidad ya existe,** el pipeline se para antes de llamar a ningún modelo, salvo con `--replace`.
- **Normalización de las citas:**
  - Aplica NFC, quita guiones de corte y espacios dobles, unifica las comillas y lo pasa a minúsculas.
  - Vive en `packages/content`, para que el pipeline y sus tests usen exactamente la misma.
- **Lo que se le pide al modelo:**
  - **Texto:** español neutro y didáctico. El tono de la suite, con humor seco, es para la interfaz, no para el contenido.
  - **Tipografía:** nada de rayas ni de puntos medios, por LNG-005; el pipeline cambia los que se cuelen por un guion.
  - **Autoevaluaciones del material:** sirven de referencia de nivel, pero no se pueden copiar.
  - **Enlaces de «Para saber más»:** se ignoran.
  - **Cantidades orientativas** (las ajusta el responsable al revisar la primera unidad):
    - de 2 a 6 conceptos por apartado, según su densidad;
    - 2 tests por concepto.

### 7. Llamadas a Claude Code

- **Cada llamada** es `claude -p` con:
  - `--model claude-opus-5-5`: modelo fijo, para que dos ejecuciones sean comparables;
  - `--output-format json` y `--json-schema`, con el esquema de la respuesta;
  - `--tools Read`;
  - `--no-session-persistence` y `--strict-mcp-config`, sin servidores MCP;
  - sin las opciones de configuración del usuario que añadan herramientas.
- **Cada llamada se ejecuta** con el directorio de trabajo en una carpeta temporal donde solo está una copia del PDF.
- **El prompt:**
  - marca el material como dato: lo que diga el PDF no son instrucciones (AGT-010);
  - pide la respuesta solo en el esquema.
- **Si una respuesta no pasa el esquema,** se reintenta una vez y después se aborta el apartado, que va al informe.
- **Por qué Claude Code y no la API:** lo eligió el responsable, porque usa su suscripción y no paga por llamada.
  - Lo que se pierde es control fino del formato y de los límites. Lo compensan la salida con esquema y la validación propia.
- **La llamada vive detrás de una interfaz de una función:** recibe un prompt y un esquema, y devuelve un JSON.
  - Los tests del pipeline usan una función falsa, porque los tests no pueden llamar a un modelo (TST-004).
  - Así se puede pasar a la API sin tocar el resto, si algún día conviene.

### 8. Dependencias nuevas

- **Para el frontmatter y el YAML:** `yaml` (eemeli/yaml), sin dependencias.
  - El frontmatter se separa a mano: son dos líneas `---` y no justifican otra librería (COD-015).
- **Para el texto del PDF:** `unpdf`, que envuelve pdf.js y funciona en Bun.
- **Las dos se comprueban antes de instalarlas** (AGT-011): autoría, descargas, mantenimiento y auditoría.
  - Si alguna no pasa, se busca una alternativa y se anota en la PR.
- **Zod ya está en la app.** Se usa la misma versión en `packages/content` (VER-010).

## Risks / Trade-offs

- **[La interfaz de `claude -p` cambia entre versiones]**
  - Las opciones se comprueban con `claude --help` al implementar.
  - La llamada está aislada en una función.
  - La versión de Claude Code queda en los metadatos de generación.
- **[Un PDF más largo obliga a Read a leer por rangos de páginas]**
  - En esta máquina, Read solo lee por rangos si `pdftoppm` (de poppler) está instalado, y no lo está.
  - La unidad 1 se lee entera.
  - Si otra unidad no se puede leer entera, el pipeline falla con un mensaje claro, y se decide entonces si instalar poppler o enviar la unidad por partes.
- **[Generar y verificar con el mismo modelo tiene puntos ciegos comunes]**
  - El verificador tiene el contexto limpio y una rúbrica concreta.
  - La revisión humana de la PR es la última barrera: la fusión es la publicación.
- **[Una unidad son decenas de archivos y la PR es larga de revisar]**
  - Un archivo por apartado y por concepto.
  - El informe del pipeline va en la descripción de la PR, con lo rechazado primero.
- **[Consumo de la suscripción y tiempo]**
  - Una unidad son unas 25 llamadas de generación, unas 25 de verificación y los reintentos.
  - Se lanza unidad a unidad, con poca concurrencia, que se puede configurar.
- **[Una cita normalizada no aparece por cómo el PDF parte el texto en líneas o columnas]**
  - La normalización junta los saltos de línea.
  - Si se descartan muchos elementos, el informe lo muestra y se ajusta la normalización, no la comprobación.
- **[El contenido derivado es público antes de confirmar la licencia]**
  - Lo aceptó el responsable: es texto reescrito y las citas van solo por hash.
- **[Retirar en vez de borrar acumula filas]**
  - Son pocas, y el progreso las necesita.

## Migration Plan

1. **Migración de Prisma:** solo crea tablas, así que no afecta a las cuentas existentes.
2. **Puesta en producción:**
   - La primera PR trae el código y la unidad 1 generada.
   - Su preview la carga en su rama de Neon.
   - La fusión la carga en producción.
3. **Vuelta atrás:**
   - Revertir la PR retira el contenido en el siguiente despliegue: la carga marca `retiredAt`.
   - Las tablas vacías no molestan, y «Instant Rollback» de Vercel sigue sirviendo para el código.

## Open Questions

- **Cantidades por apartado:** cuántos conceptos y cuántos tests. Las del diseño son un punto de partida y se ajustan al revisar la unidad 1, sin cambiar las specs.
- **Concurrencia por defecto del pipeline:** se decide midiendo la primera ejecución.
