# Tasks

## 1. Contrato de los tipos de actividad

- [x] 1.1 Sumar al contrato `ActivityType` las piezas `answer` (función de los datos que da el esquema zod de una respuesta), `prompt` (lo que se enseña antes de responder, sin la solución) y `grade` (si acierta y lo que se enseña al corregir), y exponerlas en `RegisteredActivityType` (design, decisión 4). Verificar: el test que falla si a un tipo registrado le falta una pieza cubre las tres nuevas, también el escenario «Tipo sin corrección».
- [x] 1.2 Implementar las tres piezas en el tipo `test`:
  - `answer`: `{ selected }` con índices sin repetir, dentro del rango, al menos uno, y uno solo si hay una sola correcta;
  - `prompt`: la pregunta, los textos y si hay varias correctas;
  - `grade`: acierta solo con el conjunto exacto, y da cada opción con si es correcta, si se marcó y su explicación.
  Verificar: tests de «Acierto parcial» y «Respuesta inválida» de la spec `activity-types`, y un test de que `prompt` no lleva `correct` ni `explanation`.

## 2. Datos del progreso y consultas del lector

- [x] 2.1 Añadir `ActivityAnswer` al esquema de Prisma (design, decisión 6), con cascada desde `User` y sin cascada desde `Activity`, y crear su migración, que solo crea la tabla. Verificar: `bun run --cwd apps/web db:migrate` aplica la migración en el Postgres local, y el SQL generado solo tiene `CREATE TABLE`, el índice y las claves ajenas.
- [x] 2.2 Funciones puras del árbol de una unidad en `src/features/reader/`:
  - orden de lectura en preorden;
  - poda de los descendientes de un retirado;
  - anterior y siguiente.
  Verificar: tests unitarios de «Del padre al primer hijo», «Del último hijo al siguiente padre» y «Subapartados en el índice» con datos en memoria.
- [x] 2.3 Consultas `server-only` del contenido visible: cursos con sus módulos y unidades, una unidad con su árbol, y un apartado con sus conceptos y actividades en orden. Lo retirado o con un padre retirado no se ve. Verificar: tests de base de datos (`test:db`) que cargan un contenido, retiran un apartado y un test, y comprueban «Apartado retirado», «Test retirado» y «Orden de los tests».
- [x] 2.4 Consultas del progreso: apartados leídos de una unidad y avance por unidad y por curso, sin contar los apartados sin actividades visibles. Verificar: tests de base de datos de «Último test respondido», «Test nuevo en un apartado leído», «Test retirado» (de `study-progress`), «Otra persona» y «Cuenta borrada».

## 3. Responder un test

- [x] 3.1 Comprobar `react-markdown` antes de instalarla (AGT-011): autoría, mantenimiento, licencia, dependencias y `bun audit`. Anotar el resultado en la PR. Si no pasa, proponer al responsable la salida de la design (`marked` con su lexer) antes de seguir. Verificar: la nota está en la descripción de la PR. Resultado: pasa. Es `react-markdown` del colectivo unified (remarkjs), MIT, unos 65 millones de descargas semanales, con commits hasta octubre de 2026; 10.1.0 es la última versión. `bun audit` solo muestra el aviso moderado de `glob` que ya estaba (vía lighthouse, de desarrollo).
- [x] 3.2 Acción de servidor `answerActivity` en `src/features/progress/` (design, decisión 5): sesión, actividad visible, validación con `answer`, corrección con `grade` y guardado con el `userId` de la sesión. Verificar: tests de base de datos de «Respuestas guardadas» (dos respuestas, cada una con su fecha), «Sin sesión», «Respuesta inválida» y una actividad retirada, que no guardan nada.
- [x] 3.3 Registro de presentaciones en `src/features/activities/registry.ts` y componente de cliente del test con `RadioGroup` o `Checkbox`, «Comprobar», el aviso de varias correctas, la corrección en una región `aria-live` y «Responder otra vez». Mirar antes sus fichas en el MCP de Regula. Los textos van al catálogo. Verificar: test de «Tipo sin presentación», que recorre `ACTIVITY_TYPES`, y `bun run test` de la app pasa.

## 4. Páginas del lector

- [x] 4.1 Componente de servidor para el texto de la lección: `react-markdown` con `skipHtml`, títulos desplazados para empezar en `h2`, dentro de un contenedor `.prose` con las reglas de la `.prose` de la web de Regula copiadas en `globals.css` y su ruta de origen en un comentario (design, decisión 3). Verificar: tests de «Títulos del texto», «Lista numerada» y un texto con HTML que no se pinta.
- [x] 4.2 Página del curso, `/courses/[course]`: módulos y unidades con su avance (`LinkCard`, `ProgressBar`), `noindex` y 404 si no existe o está retirado. Verificar: e2e de «Abrir un curso», «Curso que no existe» y «Sin empezar».
- [x] 4.3 Página de la unidad, `/courses/[course]/[unit]`: índice anidado con la numeración, `Badge` de leído y migas de pan. Verificar: e2e de «Subapartados en el índice» y de «Índice con avance» tras responder los tests de un apartado.
- [x] 4.4 Página del apartado, `/courses/[course]/[unit]/[section]`: `h1` con número y título, texto, tests en orden con la última respuesta ya corregida, migas de pan y `Pager`. Verificar: e2e de «Primer apartado», «Apartado que no existe», «Una sola correcta», «Varias correctas», «Acierto parcial» y «Responder dos veces», y un test de «HTML de un apartado» que pide el HTML sin responder y no encuentra explicaciones ni `correct`.
- [x] 4.5 Inicio con los cursos publicados y su avance, con el `EmptyState` cuando no hay ninguno. Verificar: e2e de «Inicio con cursos» y test unitario de la función que decide qué enseña el inicio, para «Inicio vacío».
- [x] 4.6 Página de privacidad: añadir lo que se guarda del estudio y que se borra con la cuenta. Verificar: e2e de «Datos del estudio».

## 5. Contenido de prueba y accesibilidad

- [x] 5.1 Contenido de prueba en `apps/web/e2e/content/` (design, decisión 7), cargado con `syncContent` en `global-setup`. Debe pasar la validación del contenido. Verificar: los e2e de la sección 4 corren sobre él y `bun run --cwd apps/web test:e2e` pasa.
- [x] 5.2 axe en el curso, la unidad y el apartado, este antes y después de corregir un test, en los dos temas, y un e2e que responde un test solo con el teclado. Verificar: escenarios «axe en las páginas» y «Test con el teclado» de `app-shell` en verde.

## 6. Comprobación final

- [x] 6.1 Actualizar `AGENTS.md` y `README.md` con las rutas del lector y el contrato ampliado de los tipos de actividad. Verificar: `bun run check:dev` pasa.
- [x] 6.2 Pasar todo antes de subir: `bun run lint`, `typecheck`, `test`, `test:db`, `test:e2e`, `check:dev`, `check:ci`, `check:weight`, `test:lighthouse` y `openspec validate --strict`. Verificar: todo en verde y la puerta «CI» de la PR en verde.
- [x] 6.3 Ver en local (`bun run --cwd apps/web dev`, con la unidad 1 de CIS cargada en el Postgres de desarrollo y la sesión de Google de `localhost`) un apartado de la unidad 1: responder sus tests y comprobar que queda leído. En las vistas previas no se puede entrar con Google (design.md de bootstrap-platform, decisión 10). Verificar: nota en la PR. Resultado: el responsable entró en local, respondió los tests de un apartado de la unidad 1 y quedó leído.

## Workflow follow-up

- Tras la fusión, archivar `lesson-reader` en la rama del siguiente cambio, sin PR propia.
- Propuestas no bloqueantes a Regula, al final: publicar la clase `.prose` de su web en un paquete, además de las que ya estaban pendientes. Cuando se publique, Iter sustituye su copia por el import.
