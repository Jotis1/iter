# Proposal

## Why

Con el lector, una persona lee un apartado, responde sus tests y pasa al siguiente. Nada le hace volver a lo que ya leyó, así que lo olvida. Iter ya guarda cada respuesta con su fecha. Este cambio usa esas respuestas para decidir qué conceptos toca repasar cada día y en qué momento, que es la mitad del «estudia haciendo» de la portada.

## What Changes

- **Calendario por concepto con cajas de Leitner.** Cada concepto respondido tiene una caja del 1 al 5, que fija cuándo vuelve: a 1, 3, 7, 16 o 35 días.
  - Un fallo lo devuelve a la caja 1, sea cuando sea.
  - Un acierto lo sube una caja, pero solo si el concepto ya tocaba. Así, leer un apartado y responder seguidos los tres tests de un concepto no lo sube tres cajas en un rato.
  - El primer test respondido de un concepto lo pone en la caja 1.
- **Sin estado guardado.** La caja y la fecha de cada concepto se calculan a partir de las respuestas que ya se guardan, en orden. No hay tabla nueva, y cambiar los intervalos no obliga a migrar nada.
- **Repaso dentro de cada unidad:**
  - el índice de la unidad dice cuántos conceptos tocan hoy y lleva a su repaso;
  - el repaso pregunta, uno tras otro, un test de cada concepto que toca, empezando por el que más se ha retrasado;
  - de cada concepto se pregunta el test que hace más tiempo que no se responde, para que no vuelva siempre la misma pregunta;
  - al final, un resumen de aciertos y fallos.
- **Página del curso:** cada unidad dice también cuántos conceptos tiene para repasar hoy.
- **Opciones barajadas** en el repaso y en el lector. El servidor sigue corrigiendo con el orden del archivo: la página solo manda las opciones en otro orden, cada una con su número de origen.
- **Archivo del cambio anterior:** esta rama lleva también el archivo de `lesson-reader`.

## Capabilities

### New Capabilities

- `spaced-repetition`: cuándo vuelve cada concepto y cómo se repasa. Las cajas, sus intervalos, las reglas de subir y bajar, qué toca hoy, la sesión de repaso de una unidad y qué test se pregunta.

### Modified Capabilities

- `activity-types`:
  - «Responder un test» pasa a enseñar las opciones en un orden barajado cada vez;
  - «Solución oculta hasta responder» aclara que el número de cada opción no dice nada de si es correcta.
- `lesson-reader`: el índice de la unidad dice cuántos conceptos tocan hoy y enlaza al repaso.

## Impact

- **Código en `packages/content`:** el `prompt` del test recibe con qué barajar, y la corrección nombra cada opción por su número de origen.
- **Código en `apps/web`:**
  - el calendario de Leitner, como funciones puras sin base de datos: caja, fecha, qué toca y qué test preguntar;
  - la página del repaso de una unidad;
  - las consultas de lo que toca;
  - el aviso en el índice de la unidad y en la página del curso;
  - el componente del test con las opciones barajadas;
  - los textos en el catálogo.
- **Base de datos:** nada nuevo. El calendario sale de `activity_answer`.
- **Fechas:** «hoy» se cuenta en días naturales de la zona horaria de España peninsular (`Europe/Madrid`).
- **Tests:**
  - unitarios del calendario y del barajado;
  - de base de datos para lo que toca;
  - de navegador para el repaso, con el contenido de prueba de los e2e y respuestas con fechas pasadas escritas en la base de datos.
- **Fuera de este cambio:**
  - un repaso que mezcle unidades o cursos;
  - avisos o correos de que toca repasar;
  - límites diarios o metas;
  - el tema claro, oscuro o del sistema;
  - otros tipos de actividad.
