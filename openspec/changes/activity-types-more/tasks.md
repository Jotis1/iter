# Tasks

## 1. Tipos en `packages/content`

- [x] 1.1 Sacar a un módulo compartido el `shuffle` del test, sin cambiar su comportamiento. Verificar: los tests del tipo `test` siguen en verde.
- [x] 1.2 Tipo `true-false`: carpeta con su esquema, `validate`, `generation`, `rubric`, `prompt`, `answer` y `grade` (design, decisiones 1 a 4), y su línea en `index.ts`. Verificar: tests unitarios de «Sin explicación», del `prompt` sin `correct` ni `explanation`, de una respuesta sin elección rechazada y del fallo de la spec.
- [x] 1.3 Tipo `matching`, igual. Verificar: tests unitarios de «Pocas parejas», «Lado repetido», del `prompt` con las dos listas barajadas con un `random` fijo y sin decir qué va con qué, de «Una pareja mal» y de respuestas inválidas (una izquierda repetida o que falta, un texto de la derecha que no existe).
- [x] 1.4 Tipo `ordering`, igual. Verificar: tests unitarios de «Elementos repetidos», del `prompt` que nunca sale en el orden correcto (también con un `random` que lo daría), de un orden mal con las marcas por posición y de «Orden incompleto».
- [x] 1.5 Tipo `gaps`, igual. Verificar: tests unitarios de «Hueco que falta en el texto», de un `{{n}}` repetido o fuera de rango, de «Distractor que repite una correcta», de los `segments` del `prompt`, de «Un hueco mal» y de una palabra fuera del banco.
- [x] 1.6 Comprobar que los cuatro salen en el JSON Schema de la ingesta (`activityJsonSchema`) y que `validateActivityData` valida un YAML de cada tipo. Verificar: tests de `packages/content` y `scripts/ingest` en verde.

## 2. Componentes en `apps/web`

- [x] 2.1 Buscar en el MCP de Regula `RadioGroup`, `Select`, `Button`, `Badge` y lo que haga falta para la lista de `ordering`, y añadir al catálogo `es.ts` los textos de los cuatro tipos (LOC-003, LOC-004). Verificar: `check:dev` en verde.
- [x] 2.2 Contenido de prueba de los e2e: un apartado nuevo con una actividad de cada tipo y un concepto cuyo único tipo es `matching` (design, decisión 7). Verificar: los e2e del lector y del repaso que ya existían siguen en verde. Resultado: va en un curso aparte, `curso-tipos` (módulo `tip`), para no cambiar los recuentos del curso de prueba. `actitud` tiene un verdadero o falso y un completar huecos, `fases` un ordenar y `agentes` un emparejar; el escenario del repaso usa el `matching` de `agentes`.
- [x] 2.3 `TrueFalseActivity` y su entrada en `registry.tsx`. Verificar: e2e del escenario «Fallo», respondido con el ratón y solo con el teclado.
- [x] 2.4 `MatchingActivity` y su entrada. Verificar: e2e de «Una pareja mal» y «Sin terminar», y uno solo con el teclado.
- [x] 2.5 `OrderingActivity` y su entrada. Verificar: e2e de «Orden barajado», «Mover con el teclado» (foco y anuncio) y un orden correcto que acierta.
- [x] 2.6 `GapsActivity` y su entrada, con los `Select` dentro del texto. Verificar: e2e de «Un hueco mal» y «Huecos con el teclado», y una captura a 360 px. Si no cabe, se pasa a la alternativa del diseño (riesgos) y se anota aquí. Resultado: a 360 px los desplegables caben dentro de la frase; no hace falta la alternativa.
- [x] 2.7 HTML sin solución y accesibilidad. Verificar: e2e «HTML con los tipos nuevos» y axe en el apartado nuevo, en los dos temas, antes y después de corregir cada tipo. Resultado: axe en oscuro falló por el texto vacío del `Select` de Regula (`text-placeholder`, #737373, por debajo de AA). Decisión del responsable: parche local con el token `text-tertiary` (`SELECT_PLACEHOLDER_FIX`) y propuesta a Regula.

## 3. Repaso

- [x] 3.1 Comprobar que el repaso pregunta los tipos nuevos sin cambiar su código. Si algo asume `test`, corregirlo y anotarlo aquí. Verificar: e2e «Repaso con otro tipo», y tests unitarios de «Rotación» con un test y un verdadero o falso y de «Primera respuesta de otro tipo». Resultado: el repaso no asumía el tipo; solo cambia el nombre `pickTest`, que pasa a `pickActivity`.

## 4. Ingesta

- [x] 4.1 `AMOUNTS.activitiesPerConcept = 3`, prompt de sección con tipos distintos según el concepto y regla de la cita generalizada (design, decisión 6). Verificar: tests de los prompts que comprueban el número, la petición de tipos distintos y que salen las instrucciones de los cinco tipos.
- [x] 4.2 Descartar una actividad de un tipo repetido en un concepto y contarlo en el informe. Verificar: test del pipeline con una respuesta del modelo simulada que repite un tipo («Tipos distintos»). Además, un reintento que cambia a un tipo que ya tiene otra actividad del concepto se descarta igual. Los datos de prueba del pipeline pasan a un test y un verdadero o falso por concepto.

## 5. Documentación y cierre

- [x] 5.1 Actualizar `apps/web/content/README.md` y `AGENTS.md` con los tipos y lo que se pide por concepto. Verificar: `check:dev` en verde.
- [x] 5.2 Pasar en local `lint`, `typecheck`, `test`, `test:db`, `test:e2e`, `check:dev`, `check:ci`, `check:weight`, `check:audit`, `test:lighthouse` y `openspec validate --strict`; subir la rama y abrir la PR con «CI» en verde. Verificar: enlace a la PR con los checks en verde. Resultado: https://github.com/Jotis1/iter/pull/9, con «CI» en verde. El primer intento falló por `check:colors`, que no estaba en la lista de `AGENTS.md` (ya está), y por un e2e de cerrar sesión que falló una vez y pasó al repetir.
- [x] 5.3 Que el responsable pruebe en local los cuatro tipos en el apartado de los e2e o con contenido de prueba en la base de desarrollo. Verificar: nota en la PR. Resultado: con el curso de tipos cargado en la base de desarrollo junto al real, el responsable lo probó en local y funciona.

## Workflow follow-up

- Al archivar, actualizar el propósito de `openspec/specs/activity-types/spec.md`, que solo habla del test.
- Tras fusionar, el responsable regenera la unidad 1 en local (`bun run ingest ... --replace`) y abre una PR de contenido con el informe.
