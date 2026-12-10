# Tasks

## 1. Test barajado

- [x] 1.1 Cambiar el `prompt` del tipo `test` para que reciba `random: () => number` y devuelva `options: { id, text }[]` barajadas con Fisher-Yates, con `id` el índice en el archivo; `grade` da cada opción con su `id` (design, decisión 4). La respuesta y su esquema no cambian. Verificar: tests unitarios con un `random` fijo que comprueban el orden, que los `id` son los del archivo, y que `prompt` sigue sin `correct` ni `explanation`.
- [x] 1.2 Pasar el barajado al lector: la página del apartado llama a `prompt` con `Math.random`, y el componente del test manda los `id` marcados y pinta la corrección en el orden en que pintó las opciones. Verificar: e2e «Orden barajado» (marcar la correcta por su texto, en cualquier posición, y que la corrección sea de acierto) y los e2e del lector siguen en verde.

## 2. Calendario

- [x] 2.1 `src/features/review/schedule.ts`: `dayOf(date)` en `Europe/Madrid` y `schedule(answers)` con las cajas 1 a 5 y sus intervalos (design, decisiones 1 y 2). Verificar: tests unitarios de «Caja 3», «Primer test de un concepto», «Fallo antes de tiempo», «Acierto cuando toca», «Varios aciertos seguidos», «Caja 5», «Mismo historial», y de un cambio de día a medianoche en Madrid con la hora de verano.
- [x] 2.2 Elegir qué test se pregunta de un concepto (design, decisión 3), también como función pura. Verificar: test unitario de «Rotación» y de un test sin responder que va antes.

## 3. Consultas de lo que toca

- [x] 3.1 `visibleActivities` da también el concepto de cada actividad, y `src/features/review/due.ts` calcula, para una cuenta y unas unidades, los conceptos que tocan hoy, en orden, con el test que se pregunta (design, decisión 3). `now` entra como argumento. Verificar: tests de base de datos de «Retrasado», «Concepto retirado», «Concepto sin responder», y de que un test retirado no se pregunta pero sus respuestas cuentan.
- [x] 3.2 Contar lo que toca por unidad para la página del curso, en una sola pasada por el curso. Verificar: test de base de datos con dos unidades y respuestas en las dos.

## 4. Repaso e interfaz

- [x] 4.1 Buscar en el MCP de Regula `Alert`, `Button`, `EmptyState`, `PageHeader` y lo que haga falta para el resumen, y añadir al catálogo `es.ts` los textos del aviso, el repaso, el resumen y «nada que repasar», con frases enteras y plurales (LOC-003, LOC-004). Verificar: `bun run lint` y `check:dev` en verde.
- [x] 4.2 Contexto `ActivityEvents` con `onResult(correct)`, al que llama el componente del test tras corregir, sin efecto si no hay contexto (design, decisión 5). Verificar: tests unitarios que pintan el componente con y sin contexto (sin DOM en los unitarios); que llama a `onResult` lo cubre el e2e del repaso, donde «Siguiente» solo sale tras corregir.
- [x] 4.3 Página `/courses/[course]/[unit]/review` con `ReviewSession`: un test cada vez con «Concepto X de N», «Siguiente» tras corregir, resumen al final y `EmptyState` si no toca nada; `noindex` y sesión obligatoria. Verificar: e2e «Repaso completo», «Nada que repasar», «HTML de un repaso» y un repaso hecho solo con el teclado.
- [x] 4.4 Aviso en el índice de la unidad («Hoy te tocan N conceptos» y «Repasar») y «N para repasar hoy» en cada unidad de la página del curso, solo si N > 0. Verificar: e2e «Conceptos pendientes» y «Unidad sin nada que repasar».
- [x] 4.5 Contenido y datos de los e2e: un segundo concepto con dos tests en el contenido de prueba (ya lo era `agentes`, así que el contenido no cambia), y una ayuda que escribe respuestas con fechas pasadas en la base de los e2e para la cuenta de prueba. Verificar: los e2e de 4.3 y 4.4 la usan, y axe sin fallos en el repaso, en los dos temas, antes y después de corregir.

## 5. Documentación y cierre

- [x] 5.1 Actualizar `AGENTS.md` y `README.md` con el repaso: la ruta, las cajas, que el calendario se calcula y la zona horaria. Verificar: `check:dev` en verde.
- [x] 5.2 Pasar en local `lint`, `typecheck`, `test`, `test:db`, `test:e2e`, `check:dev`, `check:ci`, `check:weight`, `check:audit` y `openspec validate --strict`; subir la rama y abrir la PR con «CI» en verde. Verificar: enlace a la PR con los checks en verde.
- [x] 5.3 Comprobar en local, con la unidad 1 de CIS y la sesión de `localhost`, que tras responder tests aparece lo que toca al día siguiente (con respuestas antiguas escritas en la base de desarrollo) y que el repaso funciona. Verificar: nota en la PR. Resultado: el responsable hizo en local el repaso de la unidad 1 con respuestas movidas dos días atrás, y funciona.
