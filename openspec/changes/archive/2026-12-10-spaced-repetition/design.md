# Design

## Context

- **Las respuestas ya están:** `activity_answer` guarda cada respuesta con su cuenta, su actividad, si acertó y cuándo, sin borrar las anteriores. Cada actividad cuelga de un concepto, y cada concepto de un apartado.
- **El lector** (`lesson-reader`):
  - las consultas de lo visible están en `src/features/reader/content.ts`, y `visibleActivities` ya poda lo retirado y lo que cuelga de un padre retirado;
  - el avance se calcula en `src/features/progress/progress.ts`;
  - cada tipo de actividad se pinta con su componente, a través de `PRESENTATIONS`;
  - el test corrige en el servidor con `answerActivity`.
- **El `prompt` del test** devuelve la pregunta, los textos en el orden del archivo y si hay varias correctas. La respuesta son índices del archivo.
- **Lo que ya está decidido** (ver proposal):
  - cajas de Leitner;
  - el calendario es por concepto;
  - el repaso va dentro de cada unidad;
  - las opciones se barajan en el lector y en el repaso.

## Goals / Non-Goals

**Goals:**
- Que el calendario sea una función pura del historial de respuestas, probada sin base de datos.
- Que el repaso use los mismos componentes y la misma acción que el lector, sin código propio por tipo.
- Que barajar no deje pasar la solución ni rompa la corrección.

**Non-Goals:**
- Guardar la caja de cada concepto en una tabla.
- Ajustar los intervalos a cada persona.
- Un repaso fuera de la unidad o con límite diario.

## Decisions

### 1. El calendario se calcula repasando el historial

`src/features/review/schedule.ts`, sin base de datos:

```ts
const INTERVALS = [1, 3, 7, 16, 35]; // días de las cajas 1 a 5

type Answer = { conceptId: string; activityId: string; correct: boolean; day: number };
type Slot = { box: 1 | 2 | 3 | 4 | 5; due: number }; // `day` y `due` son días naturales en Europe/Madrid
```

`schedule(answers)` recorre las respuestas de cada concepto en orden y aplica las reglas de la spec:

1. **Primera respuesta:** caja 1.
2. **Fallo:** caja 1 desde ese día.
3. **Acierto cuando `day >= due`:** sube una caja, como mucho hasta la 5, desde ese día.
4. **Acierto antes de tiempo:** no cambia nada.

La fecha es `due = día de la respuesta que lo dejó en la caja + INTERVALS[box - 1]`.

- **Por qué calcularlo y no guardarlo:**
  - una cuenta tiene, como mucho, unos miles de respuestas;
  - el mismo historial da siempre el mismo calendario;
  - corregir una regla no obliga a migrar datos.
  Si algún día pesa, se guarda una caché derivada, sin cambiar las specs.
- **Alternativa descartada: una tabla `concept_review` actualizada en `answerActivity`.** Duplica estado que ya está en las respuestas y obliga a mantenerlo al cambiar reglas o al retirar contenido.

### 2. Días en España

- **La función:** `dayOf(date)` convierte un instante en un número de día natural en `Europe/Madrid`, con `Intl.DateTimeFormat`. «Hoy» es `dayOf(now)`, y `now` entra como argumento para poder probarlo.
- **Por qué días y no horas:** responder a las 23:50 y repasar al día siguiente a las 8:00 es «al día siguiente», que es lo que entiende una persona.

### 3. Qué toca y qué test se pregunta

- **Las consultas:** van en `src/features/review/due.ts` y hacen dos lecturas:
  1. los conceptos visibles de las unidades pedidas, con sus tests visibles: `visibleActivities` pasa a dar también el concepto de cada actividad;
  2. las respuestas de la cuenta a cualquier actividad de esos conceptos, con la actividad y su concepto, en orden.
- **Qué toca:** un concepto visible con al menos un test visible, cuya fecha es hoy o antes. Van ordenados de más a menos retraso y, a igual retraso, por el orden de lectura.
- **Qué test se pregunta:** de los tests visibles del concepto, el que no tiene respuestas; si todos tienen, el de la última respuesta más antigua. A igualdad, el primero por orden.
- **Respuestas a tests retirados:** siguen contando en el calendario del concepto. Son historia de la persona con esa idea, y quitar un test no hace olvidar lo que se respondió en él.

### 4. Barajar sin soltar la solución

- **El `prompt` del test** recibe una función `random: () => number` y devuelve `options: { id: number; text: string }[]`, barajadas con Fisher-Yates. `id` es el índice en el archivo.
  - La respuesta sigue siendo `{ selected: id[] }`, así que el esquema de respuesta y `grade` no cambian.
  - `grade` da cada opción con su `id`, y el componente pinta la corrección en el orden en que pintó las opciones.
- **Por qué el `id` no filtra nada:** es la posición en el archivo, y el archivo no ordena las correctas de ninguna forma fija. Aun así, los tests de «Solución oculta» comprueban que el HTML no lleva `correct` ni las explicaciones.
- **Quién baraja:** la página, en el servidor, con `Math.random`, cada vez que se pinta. El orden llega ya hecho al componente de cliente, así que no hay diferencias de hidratación.
- **Alternativa descartada: barajar en el navegador.** Obliga a mandar el orden del archivo al cliente, y la primera pintura del servidor no coincidiría con la del cliente.

### 5. El repaso: una página que recorre los tests uno a uno

- **Ruta:** `/courses/[course]/[unit]/review`. El segmento estático gana a `[section]`, y ningún apartado se numera `review`.
- **El servidor** prepara la lista: para cada concepto que toca, su test, ya con su `prompt` barajado. Pinta cada test con su componente de `PRESENTATIONS`, como el lector.
- **`ReviewSession`, componente de cliente:**
  - recibe esos elementos ya pintados y enseña uno cada vez;
  - tras corregir, ofrece «Siguiente»;
  - al acabar, enseña el resumen.
- **Cómo se entera de la corrección:** un contexto de React, `ActivityEvents`, con `onResult(correct)`. El componente del test lo llama tras cada corrección, si lo hay. En el lector no hay contexto y no pasa nada. Así el repaso sirve para cualquier tipo sin tocar su código salvo esa línea, y el contrato del componente lo dice.
- **Al recargar,** el servidor vuelve a calcular qué toca. Lo ya acertado ha subido de caja y no vuelve; lo fallado ha vuelto a la caja 1 y toca mañana.
- **Alternativa descartada: una sesión guardada en el servidor.** Añade estado para algo que el historial ya resuelve.

### 6. Dónde se ve lo que toca

| Página | Qué se añade |
| --- | --- |
| Índice de la unidad | Un `Alert` de marca con «Hoy te tocan N conceptos» y el botón «Repasar», solo si N > 0 |
| Curso | En la tarjeta de cada unidad, «N para repasar hoy» junto al avance, solo si N > 0 |
| Repaso | `PageHeader` con migas hasta la unidad, el test actual con su «Concepto X de N» y, al acabar, el resumen. Sin nada que repasar, un `EmptyState` con enlace al índice |

Antes de escribirlas se mira cada componente en el MCP de Regula.

## Risks / Trade-offs

- **[Riesgo] Recalcular el calendario en cada página** lee todas las respuestas de la cuenta en la unidad o el curso. → Hoy son cientos. Si crece, una caché derivada por cuenta, sin cambiar specs.
- **[Riesgo] Un acierto antes de tiempo no cuenta,** y puede extrañar a quien relee un apartado. → La regla es la estándar de Leitner y lo que la persona eligió: leer de nuevo no es repasar. El índice sigue marcando bien qué toca.
- **[Compromiso] El orden barajado cambia en cada recarga,** también en un test ya corregido. → Es lo que se pidió: no poder memorizar la posición.
- **[Riesgo] La zona horaria** de quien estudia fuera de España peninsular. → Iter es para un curso de FP de España. Se documenta, y si hace falta se pasa a la zona del navegador sin cambiar el modelo.

## Migration Plan

1. Sin migraciones: no hay tablas nuevas.
2. Al desplegar, el calendario de cada cuenta sale de las respuestas que ya tiene. Lo respondido antes del cambio cuenta desde su fecha real.
3. **Vuelta atrás:** revertir el despliegue. No queda ningún dato que limpiar.
