# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Qué test se pregunta`
- TO: `### Requirement: Qué actividad se pregunta`

## MODIFIED Requirements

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
