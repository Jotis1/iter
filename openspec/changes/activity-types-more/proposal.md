# Proposal

## Why

Hoy toda actividad de Iter es un test. Responder siempre de la misma forma cansa, y el repaso pregunta lo mismo de la misma manera. El contrato de tipos se hizo para que añadir uno no tocara la carga, el progreso ni el repaso. Este cambio lo aprovecha con cuatro tipos que piden cosas distintas: decidir si algo es cierto, relacionar, ordenar y completar.

## What Changes

- **Cuatro tipos de actividad nuevos,** cada uno con su contrato completo (esquema, generación, validación, rúbrica, `prompt`, `answer` y `grade`) y su componente:
  - `true-false` (verdadero o falso): una afirmación, si es cierta y una explicación.
  - `matching` (emparejar): una instrucción y de 3 a 6 parejas. Se responde eligiendo, para cada elemento de la izquierda, el suyo de la derecha en un desplegable. La derecha va barajada.
  - `ordering` (ordenar): una instrucción y de 3 a 6 elementos en su orden correcto. Se enseñan barajados y se ordenan con botones de subir y bajar.
  - `gaps` (completar huecos): un texto corto con 1 a 3 huecos y un banco común de palabras, con las correctas más 2 o 3 distractores. Cada hueco se elige del banco con un desplegable dentro del texto.
- **Corrección todo o nada, con detalle.** Una respuesta acierta solo si está todo bien, como el test con varias correctas. La corrección marca cada pieza (pareja, posición o hueco) como bien o mal y da la explicación. Se puede responder otra vez.
- **Solución oculta en todos los tipos:** la página no lleva al navegador nada que diga cuál es la respuesta antes de responder.
- **Ingesta:**
  - se piden 3 actividades por concepto, en lugar de 2 tests, y de tipos distintos entre sí;
  - el modelo elige los tipos que encajan con cada concepto: `ordering` solo con una secuencia real en el material y `matching` solo con varias parejas claras;
  - el verificador recibe la rúbrica de cada tipo.
- **Repaso:** pregunta la actividad que toque de cada concepto, del tipo que sea. Las reglas del calendario no cambian.
- **Unidad 1:** no se regenera en este cambio. Tras fusionarlo, el responsable lanza `ingest --replace` en local y abre una PR de contenido. Las respuestas a los tests que se retiren siguen contando en el repaso.
- **Archivo del cambio anterior:** esta rama lleva también el archivo de `theme-choice`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `activity-types`:
  - el propósito de la spec principal, que habla de «el primer tipo: el test», se actualiza al archivar;
  - requisitos nuevos de cada tipo: datos y validación, rúbrica, cómo se responde y cómo se corrige;
  - «Solución oculta hasta responder» se amplía a todos los tipos.
- `content-ingest`: «Generación por unidad» pide 3 actividades por concepto, de tipos distintos y elegidos según el concepto.
- `spaced-repetition`: donde decía «test» pasa a decir «actividad», en «Primera respuesta», «Fallo», «Qué toca hoy», «Repaso de una unidad» y «Qué test se pregunta», que pasa a llamarse «Qué actividad se pregunta».

## Impact

- **Código en `packages/content`:**
  - cuatro carpetas nuevas en `src/activities/`, registradas en su `index.ts`;
  - tests unitarios de cada tipo: esquema, validación, `prompt` sin la solución, `answer` y `grade`.
- **Código en `apps/web`:**
  - cuatro componentes en `src/features/activities/` y sus entradas en `registry.tsx`;
  - los textos en el catálogo;
  - el contenido de prueba de los e2e, con una actividad de cada tipo.
- **Código en `scripts/ingest`:** el número de actividades por concepto y las instrucciones de reparto de tipos en el prompt.
- **Base de datos:** nada. `activity.data` y `activity_answer.answer` ya son JSON.
- **Dependencias:** ninguna nueva. Los desplegables y botones son de `@jotis-me/react`.
- **Tests:**
  - unitarios de cada tipo;
  - e2e de cada componente con el ratón y solo con el teclado, con su HTML sin solución y axe en los dos temas, antes y después de corregir;
  - e2e del repaso con un concepto de otro tipo.
- **Fuera de este cambio:**
  - regenerar la unidad 1;
  - respuestas escritas a mano o corregidas por un modelo;
  - arrastrar y soltar;
  - aciertos parciales que cuenten en el repaso.
