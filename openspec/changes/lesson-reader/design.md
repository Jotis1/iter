# Design

## Context

- **Contenido ya en la base de datos:** `content-model-and-ingest` dejó en Postgres las tablas `course`, `module`, `unit`, `section` (árbol por `parentId` y `order`), `concept` y `activity` (`type` y `data` en JSON). Cada fila tiene `retiredAt`. En producción están la unidad 1 de CIS, con 22 apartados, 101 conceptos y 197 tests.
- **Forma de la unidad 1:**
  - todos los apartados tienen tests, entre 4 y 12, también los padres (1, 2, 3 y 4);
  - 68 de los 197 tests tienen varias correctas;
  - el texto de cada apartado es Markdown, sin HTML (la validación lo rechaza), con títulos `##`, listas y negritas.
- **La app:**
  - el grupo `(app)` pide sesión con `requireSession`, y `AppShell` es su marco;
  - los textos viven en `src/data/messages/es.ts` y se leen con `t()`;
  - `internalMetadata` pone `noindex`.
- **Los e2e:**
  - arrancan el build contra un Postgres propio (`iter_e2e`);
  - escriben las sesiones en la base de datos;
  - antes de cada pasada borran los usuarios `e2e-%`.
- **Regula 0.11.1:**
  - tiene `Breadcrumbs`, `Pager`, `LinkCard`, `ProgressBar`, `RadioGroup`, `Checkbox`, `Button`, `Alert` y `Badge`;
  - no tiene componente para texto largo en Markdown;
  - su web de documentación pinta el texto largo con una clase `.prose` en `apps/docs/src/styles/global.css`, hecha solo con tokens (tamaños, colores de texto, `max-w-paragraph`). Esa hoja no se publica en ningún paquete.
- **Lo que ya está decidido** (ver proposal):
  - los tests van al final del apartado;
  - se corrigen al responder cada uno;
  - se guarda cada respuesta con su fecha;
  - no hay vista de conceptos.

## Goals / Non-Goals

**Goals:**
- Que un tipo de actividad nuevo solo añada su módulo en `packages/content` y su componente en la app.
- Que las páginas del lector no manden JavaScript salvo el de las actividades.
- Que la solución de un test no llegue al navegador antes de responderlo.

**Non-Goals:**
- Barajar las opciones de un test: se enseñan en el orden del archivo.
- Guardar por dónde va leyendo cada persona dentro de un apartado, o cuál fue el último que abrió.
- Estadísticas de aciertos o de tiempo.
- Cachear las páginas entre personas: todas dependen de la sesión.

## Decisions

### 1. Rutas

| Ruta | Página |
| --- | --- |
| `/home` | Cursos publicados con su avance |
| `/courses/[course]` | Módulos y unidades del curso, con el avance por unidad |
| `/courses/[course]/[unit]` | Índice de la unidad, con los apartados leídos marcados |
| `/courses/[course]/[unit]/[section]` | Texto del apartado y sus tests |

- **Qué va en cada segmento:**
  - `[course]` es el id del curso (`integracion-social`);
  - `[unit]` es el id de la unidad (`cis-01`);
  - `[section]` es el número del apartado (`2.1.1`).
  El id de un apartado es `cis-01/2.1.1`, así que la ruta junta `[unit]` y `[section]` para formarlo.
- **Comprobación de la cadena:** cada página comprueba que la unidad es del curso y que nada de la cadena está retirado. Si algo falla, `notFound()`.
- **Alternativa descartada:** rutas con slugs del título. Los ids ya son estables y legibles. Un slug cambiaría si se corrige un título y rompería los enlaces guardados.

### 2. Lectura del contenido publicado

- **Dónde:** un módulo `server-only` en `src/features/reader/` hace las consultas con Prisma.
- **Qué cuenta como visible:** una fila con `retiredAt` nulo, cuyo padre también es visible:
  - un apartado cuya unidad, módulo o curso están retirados no se ve;
  - un subapartado cuyo padre está retirado, tampoco.
- **Qué se calcula en memoria:** el árbol de la unidad y el orden de lectura. Se piden todos los apartados de la unidad, que son pocas filas (22 en la unidad 1), y se calculan con funciones puras:
  - **orden:** recorrido en preorden, ordenando los hermanos por `order`;
  - **retirados:** se podan los descendientes de un apartado retirado;
  - **anterior y siguiente:** salen de ese orden.
  Los tests de esas funciones no necesitan base de datos.

### 3. Texto de la lección

- **Librería:** `react-markdown` en un componente de servidor, con `skipHtml`. No manda JavaScript al navegador y no hace falta `dangerouslySetInnerHTML`.
- **Niveles de título:** un plugin pequeño los desplaza para que el más alto del texto quede en `h2`, bajo el `h1` del apartado. Así se cumple el orden de títulos aunque un texto empiece en `#` o en `###`.
- **Estilo:** el texto va dentro de un contenedor `.prose` con las mismas reglas que la `.prose` de la web de Regula, copiadas en `globals.css` con un comentario que apunta a su origen. Solo se copian las que usa una lección: párrafos, títulos `h2` y `h3`, listas, negritas, cursivas y enlaces. No se añade ningún color ni variable. Cuando Regula publique la clase en un paquete, se borra la copia y se importa.
- **Alternativa descartada: clases sueltas en cada componente de `react-markdown`.** Repetiría a mano lo que Regula ya decidió para el texto largo.
- **Alternativas descartadas:**
  - `marked` con HTML en crudo: obliga a inyectar una cadena de HTML;
  - MDX: compila código y no hace falta.
- **Antes de instalar:** `react-markdown` se revisa (AGT-011): mantenimiento, licencia, dependencias y auditoría.

### 4. Contrato de los tipos de actividad

`ActivityType` suma tres piezas en `packages/content`. Las tres son funciones puras y no dependen de React:

- **`answer`:** el esquema zod de una respuesta. Para el test es `{ selected: number[] }`, con estas reglas:
  - índices sin repetir;
  - dentro del rango de opciones;
  - al menos uno;
  - exactamente uno si el test tiene una sola correcta.
  El esquema depende de los datos, así que la pieza es una función que recibe los datos y devuelve el esquema.
- **`prompt`:** lo que se enseña antes de responder. Para el test: la pregunta, los textos de las opciones y si hay varias correctas. No lleva qué opciones son correctas ni sus explicaciones.
- **`grade`:** recibe los datos y una respuesta válida, y devuelve si acierta y lo que se enseña al corregir. Para el test, cada opción con si es correcta, si se marcó y su explicación. Acierta solo si lo marcado es exactamente el conjunto de las correctas.

La **presentación** vive en la app:

- **Registro:** `src/features/activities/registry.ts` es un mapa del id del tipo a su componente de cliente.
- **Comprobación:** un test de la app recorre `ACTIVITY_TYPES` y falla nombrando el tipo que no tiene componente.
- **Componente del test:**
  - usa `RadioGroup` o `Checkbox` de Regula según haya una o varias correctas;
  - el botón «Comprobar» es un `Button`;
  - la corrección va en una región `aria-live`.

### 5. Responder: la acción de servidor

`answerActivity(activityId, answer)` es una acción de servidor en `src/features/progress/`. Hace esto:

1. Pide la sesión con `requireSession`. Sin sesión, error y no guarda nada.
2. Carga la actividad y comprueba que es visible: ni ella, ni su concepto, ni su apartado, ni la cadena hacia arriba están retirados.
3. Valida la respuesta con el esquema del tipo. Si no vale, error y no guarda nada.
4. Corrige con `grade`.
5. Guarda la fila de la respuesta con el `userId` de la sesión. El cliente no manda nunca el usuario.
6. Devuelve la corrección.

Al volver a la página de un apartado, el servidor toma la última respuesta de cada test, la corrige con `grade` y pinta el test ya corregido, con «Responder otra vez». La solución solo llega en el HTML de un test que ya se respondió.

- **Alternativa descartada:** corregir en el navegador. Obliga a mandar la solución antes de responder y a fiarse de lo que diga el cliente.

### 6. Datos del progreso

```prisma
model ActivityAnswer {
  id         String   @id @default(cuid())
  userId     String
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  activityId String
  activity   Activity @relation(fields: [activityId], references: [id])
  answer     Json
  correct    Boolean
  answeredAt DateTime @default(now())

  @@index([userId, activityId])
  @@map("activity_answer")
}
```

- **Una sola tabla.** «Leído» se calcula: un apartado está leído si cada una de sus actividades visibles tiene al menos una respuesta de la cuenta. Así, un test nuevo en un apartado leído lo vuelve a dejar pendiente, como pide la spec, sin migrar nada.
- **Sin cascada hacia la actividad.** El contenido no se borra, se retira, así que las respuestas a lo retirado se quedan y dejan de contar porque la actividad no es visible.
- **Cálculo del avance:**
  - una consulta trae los ids de actividad distintos que la cuenta ha respondido dentro de la unidad, o del curso para el inicio y la página del curso;
  - se cruzan en memoria con las actividades visibles por apartado.
  Con cientos de actividades por curso no hace falta más.
- **Alternativa descartada: una tabla de apartados leídos.** Habría que mantenerla al publicar tests nuevos o retirar los existentes, y la carga del contenido tendría que tocar el progreso.

### 7. Contenido de prueba de los e2e

- **Dónde:** `apps/web/e2e/content/`, un curso pequeño propio.
- **Qué lleva:**
  - una unidad con un apartado padre y un subapartado;
  - un test de una correcta y otro de varias;
  - un apartado en `draft`.
- **Cómo se carga:** `global-setup` lo carga con `syncContent` en `iter_e2e`. No se usa el contenido real, que cambia con cada unidad.
- **Inicio vacío:** el escenario de inicio vacío deja de poder verse en los e2e, porque su base de datos ya tiene un curso. Se comprueba con un test de la función que decide qué enseña el inicio.
- **Retirados:** los escenarios de lo retirado se cubren en los tests de base de datos de las consultas del lector, que cargan, retiran y vuelven a leer.

### 8. Componentes de Regula por página

| Página | Componentes |
| --- | --- |
| Inicio y curso | `PageHeader`, `LinkCard` por curso o unidad, `ProgressBar` |
| Índice de la unidad | `PageHeader` con `Breadcrumbs`; lista anidada de enlaces; `Badge` «Leído» |
| Apartado | `PageHeader` con `Breadcrumbs`, texto, tests, `Pager` al final |

Antes de escribir cada página se mira la ficha del componente en el MCP de Regula (`get_component`).

## Risks / Trade-offs

- **[Riesgo] La `.prose` de Regula no está publicada y la copia puede quedarse atrás.** → La copia lleva un comentario con la ruta de origen y se propone a Regula publicarla en `@jotis-me/react/styles.css` o en `@jotis-me/tokens`, entre las propuestas no bloqueantes del final. Al publicarse, se sustituye la copia por el import.
- **[Riesgo] `react-markdown` trae varias dependencias (unified, remark, mdast).** → Solo corre en el servidor, no suma peso a la página. Se audita antes de instalarlo (AGT-011). Si no pasa la revisión, `marked` con su lexer y un pintor propio a React es la salida.
- **[Riesgo] Calcular el avance en memoria no escala a cursos muy grandes.** → Hoy hay cientos de actividades por curso. Si crece, se pasa a una consulta agregada sin cambiar las specs.
- **[Compromiso] Sin barajar las opciones,** la posición de la correcta se puede recordar al responder otra vez. → Se acepta en este cambio. La repetición espaciada decidirá si baraja.
- **[Compromiso] El inicio vacío ya no se ve en los e2e.** → Lo cubre un test de la función que decide qué enseña el inicio, y el componente `EmptyState` no cambia.

## Migration Plan

1. La migración crea `activity_answer` y no toca nada más. Se aplica con `prisma migrate deploy` en el build, como las anteriores.
2. Las páginas nuevas no cambian ninguna ruta existente.
3. **Vuelta atrás:** revertir el despliegue. La tabla nueva puede quedarse; nadie más la lee.
