# activity-types Specification

## Purpose

El contrato que cumple cada tipo de actividad de Iter, para que añadir uno nuevo no toque el resto, y el primer tipo: el test.

## Requirements

### Requirement: Contrato de un tipo de actividad
Cada tipo de actividad SHALL ser un módulo propio con un identificador. SHALL traer siete piezas: el esquema de sus datos, las instrucciones de generación, las reglas de validación, la rúbrica de verificación, lo que se enseña antes de responder (sin la solución), el esquema de una respuesta y la corrección, que recibe los datos y una respuesta y dice si acierta y qué enseñar. La presentación en pantalla SHALL vivir en la app, una por tipo.

#### Scenario: Tipo incompleto
- **WHEN** un tipo de actividad no trae su rúbrica de verificación
- **THEN** los tipos no compilan o sus tests fallan, nombrando el tipo y la pieza que falta

#### Scenario: Tipo sin corrección
- **WHEN** un tipo de actividad no trae su corrección
- **THEN** los tipos no compilan o sus tests fallan, nombrando el tipo y la pieza que falta

### Requirement: Registro de tipos
Los tipos de actividad SHALL registrarse en un único sitio. Añadir un tipo SHALL consistir en crear su módulo, registrarlo y añadir su presentación en la app, sin cambiar el modelo de contenido, el pipeline, la carga ni el progreso.

#### Scenario: Tipo desconocido
- **WHEN** un archivo de contenido trae una actividad de un tipo que no está registrado
- **THEN** la validación falla y nombra el tipo y el archivo

#### Scenario: Tipo sin presentación
- **WHEN** se registra un tipo de actividad que no tiene presentación en la app
- **THEN** los tests de la app fallan y nombran el tipo

### Requirement: Test
El tipo `test` SHALL ser una pregunta con entre 3 y 5 opciones, de las que una o varias son correctas. Cada opción SHALL llevar una explicación de por qué es correcta o no. La pregunta SHALL poder responderse sin ver el texto de la lección delante.

#### Scenario: Sin opción correcta
- **WHEN** un test no tiene ninguna opción marcada como correcta
- **THEN** la validación falla y nombra el test

#### Scenario: Opciones repetidas
- **WHEN** dos opciones de un test tienen el mismo texto
- **THEN** la validación falla y nombra el test

#### Scenario: Opción sin explicación
- **WHEN** una opción no trae explicación
- **THEN** la validación falla y nombra el test y la opción

### Requirement: Rúbrica del test
La rúbrica del test SHALL pedir al verificador que compruebe cuatro cosas. Las correctas lo son según el material. Las incorrectas son plausibles y claramente falsas según el material. La pregunta evalúa el concepto del que cuelga. Ni la pregunta ni las opciones copian literalmente una autoevaluación del material.

#### Scenario: Correcta que no lo es
- **WHEN** el verificador encuentra una opción marcada como correcta que el material contradice
- **THEN** rechaza el test y lo dice en los motivos

### Requirement: Responder un test
Un test SHALL responderse marcando opciones y pulsando «Comprobar». Las opciones SHALL enseñarse en un orden barajado cada vez que se pinta el test, en el lector y en el repaso. Si tiene una sola correcta, SHALL poder marcarse una sola opción. Si tiene varias, SHALL avisarse de que hay que marcar todas las correctas y SHALL poder marcarse más de una. «Comprobar» no SHALL enviar nada mientras no haya ninguna opción marcada.

#### Scenario: Una sola correcta
- **WHEN** una persona marca una opción de un test con una sola correcta y luego marca otra
- **THEN** queda marcada solo la segunda

#### Scenario: Varias correctas
- **WHEN** una persona abre un test con dos opciones correctas
- **THEN** ve el aviso de que hay varias correctas y puede marcar más de una

#### Scenario: Orden barajado
- **WHEN** una persona marca una opción de un test barajado y comprueba
- **THEN** la corrección es la de la opción que marcó, no la de la que ocupaba ese lugar en el archivo

### Requirement: Corrección del test
Una respuesta a un test SHALL acertar solo si marca exactamente las opciones correctas. La corrección SHALL hacerse en el servidor. Al corregir, SHALL mostrarse si acertó, qué opciones eran correctas y la explicación de cada opción, y SHALL poder responderse otra vez.

#### Scenario: Acierto parcial
- **WHEN** un test tiene dos correctas y la persona marca solo una de ellas
- **THEN** la respuesta cuenta como fallo, y se ven las dos correctas y la explicación de cada opción

#### Scenario: Respuesta inválida
- **WHEN** llega al servidor una respuesta que marca una opción que el test no tiene, o varias en un test de una sola correcta
- **THEN** Iter la rechaza y no guarda nada

### Requirement: Solución oculta hasta responder
Antes de que la persona responda, la página no SHALL llevar al navegador qué opciones son correctas ni sus explicaciones. El identificador con el que el navegador nombra cada opción no SHALL depender de si es correcta.

#### Scenario: HTML de un apartado
- **WHEN** se pide el HTML de un apartado que la persona no ha respondido
- **THEN** no contiene las explicaciones de las opciones ni qué opción es correcta

#### Scenario: HTML de un repaso
- **WHEN** se pide el HTML del repaso de una unidad
- **THEN** no contiene las explicaciones de las opciones ni qué opción es correcta
