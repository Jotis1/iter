# spaced-repetition Specification

## Purpose

Cuándo vuelve cada concepto que una persona ha estudiado y cómo lo repasa: las cajas de Leitner y sus intervalos, las reglas para subir y bajar, qué toca cada día y la sesión de repaso de una unidad.

## Requirements

### Requirement: Cajas e intervalos
Cada concepto que una cuenta ha respondido SHALL estar en una caja del 1 al 5. La caja SHALL fijar cuándo vuelve a tocar, contando desde el día de la respuesta que lo dejó en ella: 1, 3, 7, 16 o 35 días.

#### Scenario: Caja 3
- **WHEN** una respuesta del 2 de marzo deja un concepto en la caja 3
- **THEN** el concepto vuelve a tocar el 9 de marzo

### Requirement: Primera respuesta
Un concepto SHALL entrar en el calendario de una cuenta con la primera respuesta de esa cuenta a cualquiera de sus actividades, acierte o no, y SHALL entrar en la caja 1.

#### Scenario: Primer test de un concepto
- **WHEN** una persona responde por primera vez un test de un concepto, y acierta
- **THEN** el concepto queda en la caja 1 y toca al día siguiente

#### Scenario: Concepto sin responder
- **WHEN** una persona no ha respondido ninguna actividad de un concepto
- **THEN** el concepto no toca nunca en su repaso

#### Scenario: Primera respuesta de otro tipo
- **WHEN** lo primero que una persona responde de un concepto es un ordenar, y lo falla
- **THEN** el concepto queda en la caja 1 y toca al día siguiente

### Requirement: Fallo
Un fallo en cualquier actividad de un concepto SHALL devolver el concepto a la caja 1, aunque no tocara todavía.

#### Scenario: Fallo antes de tiempo
- **WHEN** un concepto está en la caja 4 y la persona falla uno de sus tests leyendo su apartado otra vez
- **THEN** el concepto pasa a la caja 1 y toca al día siguiente

### Requirement: Acierto
Un acierto SHALL subir el concepto una caja, hasta la 5, solo si el concepto tocaba ese día o antes. Un acierto en un concepto que aún no tocaba SHALL guardarse sin mover su caja.

#### Scenario: Acierto cuando toca
- **WHEN** un concepto en la caja 2 toca hoy y la persona acierta uno de sus tests
- **THEN** pasa a la caja 3 y toca dentro de 7 días

#### Scenario: Varios aciertos seguidos
- **WHEN** una persona lee un apartado por primera vez y acierta seguidos los tres tests de un concepto
- **THEN** el concepto queda en la caja 1, no en la 3

#### Scenario: Caja 5
- **WHEN** un concepto en la caja 5 toca y la persona acierta
- **THEN** se queda en la caja 5 y toca dentro de 35 días

### Requirement: Calendario calculado
La caja y la fecha de cada concepto SHALL calcularse a partir de las respuestas guardadas, en el orden en que se dieron. Iter no SHALL guardar la caja aparte, de modo que el mismo historial dé siempre el mismo calendario.

#### Scenario: Mismo historial
- **WHEN** se calcula dos veces el calendario de una cuenta sin respuestas nuevas entre medias
- **THEN** sale el mismo para cada concepto

### Requirement: Qué toca hoy
Un concepto SHALL tocar hoy cuando su fecha es hoy o anterior, contando los días naturales en la hora de España peninsular. Solo SHALL tocar un concepto visible que tenga al menos una actividad visible.

#### Scenario: Retrasado
- **WHEN** un concepto tocaba hace cinco días y la persona no ha repasado
- **THEN** toca hoy

#### Scenario: Concepto retirado
- **WHEN** se retira un concepto que una persona tenía en el calendario
- **THEN** deja de tocar en su repaso

### Requirement: Repaso de una unidad
Cada unidad SHALL tener una página de repaso que pregunte, una tras otra, una actividad de cada concepto de la unidad que toca hoy, del tipo que sea, empezando por el concepto que lleva más días de retraso. Cada respuesta SHALL corregirse y guardarse como cualquier otra. Al terminar, SHALL mostrar cuántas ha acertado y cuántas ha fallado.

#### Scenario: Repaso completo
- **WHEN** a una persona le tocan dos conceptos de una unidad, abre su repaso y responde los dos
- **THEN** ve el resumen con sus aciertos y fallos, y el índice de la unidad ya no dice que le toque nada

#### Scenario: Nada que repasar
- **WHEN** una persona abre el repaso de una unidad en la que no le toca nada
- **THEN** ve que hoy no tiene nada que repasar ahí y un enlace al índice de la unidad

#### Scenario: Repaso con otro tipo
- **WHEN** la actividad que toca de un concepto es un emparejar
- **THEN** el repaso lo pregunta como emparejar y, tras corregirlo, ofrece la siguiente

### Requirement: Qué actividad se pregunta
En el repaso, de cada concepto SHALL preguntarse la actividad visible que la persona respondió hace más tiempo, sea del tipo que sea. Una actividad que nunca ha respondido SHALL ir antes que cualquiera respondida.

#### Scenario: Rotación
- **WHEN** un concepto tiene un test y un verdadero o falso, y la persona respondió el test ayer y el verdadero o falso hace una semana
- **THEN** el repaso pregunta el verdadero o falso

### Requirement: Aviso de lo que toca
El índice de una unidad SHALL decir cuántos conceptos de la unidad tocan hoy y enlazar a su repaso cuando haya alguno. La página del curso SHALL decir, en cada unidad, cuántos conceptos tocan hoy.

#### Scenario: Conceptos pendientes
- **WHEN** a una persona le tocan hoy tres conceptos de la unidad 1
- **THEN** el índice de la unidad dice que le tocan tres y enlaza al repaso, y el curso muestra lo mismo en la tarjeta de la unidad
