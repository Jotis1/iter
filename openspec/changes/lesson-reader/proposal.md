# Proposal

## Why

La unidad 1 de CIS ya está publicada en la base de datos de producción, pero nadie puede verla: Iter no tiene ninguna página que pinte contenido. Este es el tercero de los cambios en que se partió Iter. Trae el lector, el test en pantalla y el progreso de cada cuenta, que es lo mínimo para que alguien pueda estudiar una unidad de principio a fin.

## What Changes

- **Navegación:** el inicio lista los cursos publicados. Cada curso lleva a sus módulos y unidades, y cada unidad a su índice de apartados, con los subapartados en su sitio y el orden del material.
- **Lectura de un apartado:**
  - una página por apartado con su texto de lección, en Markdown pintado en el servidor con los estilos de texto largo de Regula;
  - migas de pan hasta la unidad;
  - enlaces al apartado anterior y al siguiente.
- **Tests al final del apartado:**
  - debajo del texto, las actividades de los conceptos del apartado, en su orden;
  - cada pregunta se corrige al responderla y enseña la explicación de cada opción;
  - cuando hay varias correctas, se avisa de que hay que marcarlas todas;
  - la corrección la hace el servidor, no el navegador.
- **Progreso por cuenta:**
  - cada respuesta se guarda con su fecha, si acertó y qué se marcó, sin borrar las anteriores, para la repetición espaciada que llegará después;
  - un apartado cuenta como leído cuando se han respondido todos sus tests;
  - el índice de la unidad, la unidad y el curso enseñan cuánto se lleva.
- **Tipos de actividad:** el contrato suma lo que dejó pendiente el cambio anterior:
  - en `packages/content`, lo que se enseña antes de responder, el esquema de una respuesta y la corrección, como funciones puras;
  - en la app, la presentación, un componente por tipo.
  Añadir un tipo sigue siendo crear su módulo y registrarlo, más su componente en la app.
- **Inicio:** deja de decir que no hay nada que estudiar cuando hay cursos publicados.
- **Privacidad:** la página de privacidad suma el progreso a los datos que guarda Iter.
- **Archivo del cambio anterior:** esta rama lleva también el archivo de `content-model-and-ingest`.

## Capabilities

### New Capabilities

- `lesson-reader`: cómo se recorre y se lee el contenido publicado. Las páginas de curso, unidad y apartado, el texto de la lección, el orden de los apartados, la navegación entre ellos y qué pasa con lo retirado.
- `study-progress`: qué guarda Iter de lo que estudia cada cuenta y cómo lo enseña. Las respuestas con su fecha, el apartado leído y el avance por unidad y curso.

### Modified Capabilities

- `activity-types`:
  - el contrato suma la corrección y la presentación;
  - el registro exige que cada tipo tenga su componente en la app;
  - el test define cómo se responde y cómo se corrige.
- `app-shell`:
  - el inicio con sesión lista los cursos cuando hay alguno publicado;
  - la página de privacidad nombra el progreso;
  - axe se pasa también a las páginas del lector.

## Impact

- **Código nuevo en `apps/web`:**
  - las rutas del lector, bajo el grupo `(app)`, que pide sesión;
  - la acción de servidor que corrige y guarda una respuesta;
  - las consultas del contenido publicado y del progreso;
  - el componente del test;
  - los textos en el catálogo.
- **Código nuevo en `packages/content`:** la vista sin solución, el esquema de respuesta y la corrección del test, que usa la app.
- **Base de datos:** una tabla nueva, las respuestas, ligada a la cuenta y a la actividad. Que un apartado esté leído se calcula a partir de ellas. La migración solo crea la tabla. Al borrar una cuenta, se borran sus respuestas.
- **Dependencias:** una librería para pintar Markdown en el servidor, revisada antes de instalarla (AGT-011).
- **Tests:**
  - unitarios de la corrección;
  - de base de datos para el progreso;
  - de navegador (Playwright y axe) con un contenido de prueba propio, cargado en el Postgres de los e2e.
- **Fuera de este cambio:**
  - la vista de conceptos o glosario;
  - la repetición espaciada y los repasos;
  - los demás tipos de actividad;
  - las imágenes;
  - cualquier cambio en el contenido o en la ingesta.
