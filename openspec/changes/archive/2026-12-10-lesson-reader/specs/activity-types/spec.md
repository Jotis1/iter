# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Responder un test
Un test SHALL responderse marcando opciones y pulsando «Comprobar». Si tiene una sola correcta, SHALL poder marcarse una sola opción. Si tiene varias, SHALL avisarse de que hay que marcar todas las correctas y SHALL poder marcarse más de una. «Comprobar» no SHALL enviar nada mientras no haya ninguna opción marcada.

#### Scenario: Una sola correcta
- **WHEN** una persona marca una opción de un test con una sola correcta y luego marca otra
- **THEN** queda marcada solo la segunda

#### Scenario: Varias correctas
- **WHEN** una persona abre un test con dos opciones correctas
- **THEN** ve el aviso de que hay varias correctas y puede marcar más de una

### Requirement: Corrección del test
Una respuesta a un test SHALL acertar solo si marca exactamente las opciones correctas. La corrección SHALL hacerse en el servidor. Al corregir, SHALL mostrarse si acertó, qué opciones eran correctas y la explicación de cada opción, y SHALL poder responderse otra vez.

#### Scenario: Acierto parcial
- **WHEN** un test tiene dos correctas y la persona marca solo una de ellas
- **THEN** la respuesta cuenta como fallo, y se ven las dos correctas y la explicación de cada opción

#### Scenario: Respuesta inválida
- **WHEN** llega al servidor una respuesta que marca una opción que el test no tiene, o varias en un test de una sola correcta
- **THEN** Iter la rechaza y no guarda nada

### Requirement: Solución oculta hasta responder
Antes de que la persona responda, la página no SHALL llevar al navegador qué opciones son correctas ni sus explicaciones.

#### Scenario: HTML de un apartado
- **WHEN** se pide el HTML de un apartado que la persona no ha respondido
- **THEN** no contiene las explicaciones de las opciones ni qué opción es correcta
