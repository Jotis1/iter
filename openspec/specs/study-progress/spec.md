# study-progress Specification

## Purpose

Qué guarda Iter de lo que estudia cada cuenta y cómo se lo enseña: cada respuesta con su fecha, qué apartados están leídos y cuánto se lleva de cada unidad y de cada curso.

## Requirements

### Requirement: Respuestas guardadas
Cada vez que una persona responde una actividad, Iter SHALL guardar en su cuenta qué actividad era, qué marcó, si acertó y cuándo. Una respuesta nueva a la misma actividad SHALL guardarse aparte, sin cambiar ni borrar las anteriores.

#### Scenario: Responder dos veces
- **WHEN** una persona falla un test y luego lo responde otra vez y acierta
- **THEN** su cuenta tiene dos respuestas a ese test, cada una con su fecha y su resultado

### Requirement: Progreso privado
El progreso de una cuenta SHALL verlo solo esa cuenta. Una respuesta SHALL guardarse solo con sesión y siempre en la cuenta de la sesión, nunca en otra que diga la petición.

#### Scenario: Otra persona
- **WHEN** dos personas estudian la misma unidad
- **THEN** cada una ve solo sus respuestas y su avance

#### Scenario: Sin sesión
- **WHEN** llega una respuesta sin sesión
- **THEN** Iter la rechaza y no guarda nada

### Requirement: Apartado leído
Un apartado SHALL contar como leído para una cuenta cuando esa cuenta ha respondido al menos una vez cada una de las actividades publicadas del apartado, acierte o no. Un apartado sin actividades publicadas no SHALL contar en el avance.

#### Scenario: Último test respondido
- **WHEN** una persona responde el último test que le faltaba de un apartado, aunque lo falle
- **THEN** el apartado pasa a leído

#### Scenario: Test nuevo en un apartado leído
- **WHEN** se publica un test nuevo en un apartado que una persona tenía leído
- **THEN** el apartado deja de contar como leído para ella hasta que responda ese test

### Requirement: Avance visible
El índice de la unidad SHALL marcar qué apartados están leídos. La página del curso SHALL mostrar, por unidad, cuántos apartados lleva leídos de los que cuentan, y el inicio SHALL mostrar lo mismo por curso.

#### Scenario: Índice con avance
- **WHEN** una persona tiene leídos 3 de los 22 apartados de la unidad 1
- **THEN** el índice marca esos 3 como leídos, y el curso muestra 3 de 22 en la unidad 1

#### Scenario: Sin empezar
- **WHEN** una persona abre por primera vez un curso
- **THEN** ve cada unidad con 0 apartados leídos

### Requirement: Respuestas a contenido retirado
Las respuestas a actividades que se retiran SHALL conservarse, pero no SHALL contar en el avance. Si la actividad vuelve a publicarse, sus respuestas SHALL contar de nuevo.

#### Scenario: Test retirado
- **WHEN** se retira un test que una persona había respondido
- **THEN** su respuesta sigue guardada y el avance ya no la tiene en cuenta

### Requirement: Borrado con la cuenta
Al borrarse una cuenta, Iter SHALL borrar todo su progreso.

#### Scenario: Cuenta borrada
- **WHEN** se borra una cuenta que tenía respuestas
- **THEN** no queda ninguna respuesta de esa cuenta en la base de datos
