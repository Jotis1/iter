# Design

## Context

- **El contrato** (`packages/content/src/activities/contract.ts`) ya trae lo necesario: `schema`, `generation`, `validate`, `rubric`, `prompt(data, random)`, `answer(data)` y `grade(data, answer)`. `register()` borra los tipos y `ACTIVITY_TYPES` es la única lista.
- **El test es el modelo a seguir:**
  - nombra cada opción por su índice en el archivo (`id`) y baraja con Fisher-Yates;
  - su componente usa `answerActivity`, avisa con `useActivityEvents().onResult` y mueve el foco tras comprobar;
  - sus textos van en `es.test`.
- **Lo que ya es genérico:** `PRESENTATIONS`, en `registry.tsx`, elige el componente por `type`. El lector, el progreso, el calendario y la elección del repaso no miran el tipo. Un test de la app falla si un tipo registrado no tiene componente.
- **La ingesta:**
  - el JSON Schema de la respuesta ya es un `anyOf` con una rama por tipo registrado;
  - los prompts juntan `generation` y `rubric` de todos los tipos;
  - `AMOUNTS.testsPerConcept = 2`;
  - el id de cada actividad es `<concepto>/<tipo>-<n>`.
- **Regula** da `RadioGroup`, `Select` (con `size`, `aria-label` y `placeholder`), `Button` (con `iconOnly`), `Badge` y `Alert`.

## Goals / Non-Goals

**Goals:**
- Cuatro tipos que solo tocan su carpeta, su línea en `index.ts`, su componente y su línea en `registry.tsx`, como promete el contrato. Si algo más tiene que cambiar, el contrato tenía un hueco y se dice.
- Que ninguna pieza que llega al navegador antes de responder deje deducir la solución.
- Que todo se pueda responder solo con el teclado, con componentes de Regula.

**Non-Goals:**
- Una abstracción común de «actividad con piezas» para los cuatro. Se comparten como mucho el barajado y los textos de error; el resto se repite poco y se lee mejor por separado.
- Corrección parcial que cuente en el calendario.

## Decisions

### 1. Ids de tipo en inglés

Los ids son `true-false`, `matching`, `ordering` y `gaps`. Como `test`, salen en los YAML y en los ids de actividad (`cis-01/actitud/matching-1`). Los nombres para el modelo y el informe (`name`) van en español: «verdadero o falso», «emparejar», «ordenar» y «completar huecos».

- **Por qué en inglés:** las claves de los datos ya lo están (`question`, `options`, `correct`) y son identificadores de código (LNG-001).

### 2. Datos de cada tipo

```yaml
# true-false
statement: …
correct: true            # si la afirmación es verdadera
explanation: …

# matching
instruction: Relaciona cada autor con su idea.
pairs:                   # de 3 a 6
  - { left: …, right: … }
explanation: …

# ordering
instruction: Ordena las fases del proceso.
items: [ …, …, … ]       # de 3 a 6, en el orden correcto
explanation: …

# gaps
text: "La {{1}} es la forma aprendida de responder ante {{2}}."
gaps: [ actitud, un objeto o una idea ]   # la palabra de {{1}}, la de {{2}}...: de 1 a 3
distractors: [ …, … ]    # 2 o 3
explanation: …
```

- **Una sola explicación por actividad** en los tipos nuevos. En el test cada opción explica por qué es correcta o no. Aquí la pieza ya dice lo que es: una pareja, una posición o una palabra. Una explicación por actividad, sobre la idea que evalúa, basta y se verifica mejor.
- **`validate`** comprueba lo que el esquema no puede:
  - lados sin textos repetidos en `matching`;
  - elementos sin repetir en `ordering`;
  - en `gaps`, que cada `{{n}}` de 1 a `gaps.length` sale una sola vez en `text` y no hay otros, y que no se repite ninguna palabra entre `gaps` y `distractors`, sin distinguir mayúsculas.
  Cada problema nombra su campo (`pairs.2.right`, `distractors.0`).

### 3. Lo que se enseña antes de responder

Regla general: lo que llega al navegador antes de responder no puede codificar el lugar de una pieza en la solución.

- **El test cumple la regla** porque el índice de una opción no dice si es correcta.
- **En los tipos nuevos, el índice sí es la solución:**
  - en `ordering`, el índice de un elemento es su posición correcta;
  - en `matching`, la derecha 2 va con la izquierda 2;
  - en `gaps`, las primeras palabras del banco son las correctas.
- **Por eso, esas piezas se nombran por su texto,** que `validate` garantiza que no se repite.

| Tipo | `prompt` | Respuesta |
| --- | --- | --- |
| `true-false` | `{ statement }` | `{ value: boolean }` |
| `matching` | `{ instruction, left: {id,text}[], right: string[] }`, con la izquierda y la derecha barajadas por separado | `{ matches: {left: id, right: string}[] }`, con cada `left` una vez |
| `ordering` | `{ instruction, items: string[] }`, barajados y nunca en el orden correcto | `{ order: string[] }`, una permutación de los elementos |
| `gaps` | `{ segments: (string \| {gap: n})[], bank: string[] }`, con el banco barajado | `{ filled: string[] }`, una palabra del banco por hueco |

- **La izquierda de `matching`** conserva su índice como `id`, porque no revela nada.
- **`answer(data)`** comprueba que cada texto existe en la actividad. Si no, la respuesta es inválida y el servidor no guarda nada.
- **Si el barajado de `ordering`** da justo el orden correcto, se rota una posición.
- **Esto cumple** el requisito modificado «Solución oculta hasta responder».

### 4. Corrección

`grade` devuelve `correct` y un `feedback` con cada pieza:

- **`true-false`:** el valor elegido, el correcto y la explicación.
- **`matching`:** cada izquierda con la derecha elegida, la correcta y si coinciden, y la explicación.
- **`ordering`:** el orden enviado con la marca de cada posición, el orden correcto y la explicación.
- **`gaps`:** cada hueco con la palabra elegida, la correcta y si coinciden, y la explicación.

`correct` es todo o nada.

### 5. Componentes

Hay uno por tipo en `src/features/activities/`, con el mismo esqueleto que `TestActivity`: `answerActivity`, errores del catálogo, `onResult`, foco tras comprobar en «Responder otra vez» y anuncio del resultado. Antes de escribirlos se buscan en el MCP de Regula los componentes que hagan falta.

- **`true-false`:** un `RadioGroup` con «Verdadero» y «Falso».
- **`matching`:** una fila por cada elemento de la izquierda, con su texto como etiqueta de un `Select` (`placeholder` «Elige»). Las opciones son la derecha barajada.
- **`ordering`:** una lista ordenada. Cada elemento lleva `Button` de solo icono para subir y bajar, con nombre «Subir {texto}» y «Bajar {texto}». En el primero, «Subir» está deshabilitado, y en el último, «Bajar». Tras mover, el foco sigue en el mismo botón del elemento movido y una región `aria-live` anuncia «{texto}: posición {n} de {total}».
- **`gaps`:** el texto con un `Select` `sm` en cada hueco, con `aria-label` «Hueco {n}» y `placeholder` «Elige». Las opciones son el banco barajado.
- **«Comprobar»** está desactivado o no envía hasta que esté todo elegido, igual que el test sin opciones marcadas.
- **Las marcas de bien y mal** usan `Badge` de color con texto, no solo color (ACC).

### 6. Ingesta

- `AMOUNTS.testsPerConcept` pasa a `activitiesPerConcept: 3`.
- El prompt de sección pide tres actividades **de tipos distintos**, elegidos según lo que el concepto permita evaluar, y recuerda cuándo no usar `ordering` ni `matching`.
- La regla de la cita del preámbulo pasa de «lo que hace correctas sus opciones correctas» a «lo que hace correcta la respuesta de la actividad».
- **Si un concepto trae dos actividades del mismo tipo,** el pipeline guarda la primera y descarta la otra. El informe lo cuenta en el mismo bloque que las citas que no aparecen. No se regenera: sería otra llamada por un fallo menor, y el concepto se queda con dos actividades.

### 7. Contenido de los e2e

`apps/web/e2e/content/` gana una actividad de cada tipo nuevo en un apartado propio, para no cambiar los recuentos que ya comprueban los e2e del lector y del repaso. Un concepto con un `matching` sirve para el escenario «Repaso con otro tipo».

## Risks / Trade-offs

- **[Riesgo] Un `Select` de Regula dentro de una frase.** Tiene el marco de `Input` y puede romper el texto en móvil. → Se usa `sm` y un ancho ajustado. Si en 360 px no cabe bien, los huecos se numeran en el texto («(1) ____») y los `Select` van debajo, cada uno con su etiqueta «Hueco 1». El comportamiento de la spec no cambia, así que basta con anotarlo en la tarea.
- **[Riesgo] El modelo fuerza tipos.** Por ejemplo, un `ordering` sobre una lista sin orden. → La rúbrica lo rechaza, y el prompt dice cuándo no usarlos. Al regenerar la unidad 1 se revisa el reparto en el informe.
- **[Compromiso] Una sola explicación por actividad** dice menos que la de cada opción del test. → Se puede ampliar más adelante sin romper los datos: sería un campo opcional por pieza.
- **[Compromiso] Responder por texto** obliga a que los textos no se repitan. `validate` ya lo exige, y el servidor rechaza un texto que no está en la actividad.

## Migration Plan

- **Sin migración de datos.** El contenido publicado solo tiene tests, que no cambian.
- **Al fusionar,** el despliegue carga lo mismo que hoy.
- **La unidad 1 con los tipos nuevos** llega después, en una PR de contenido del responsable.
- **Para volver atrás,** se revierte la PR. Si ya se publicó contenido con los tipos nuevos, antes hay que revertir esa PR de contenido, porque la carga rechaza un tipo no registrado.
