# Spec Delta

## MODIFIED Requirements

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

### Requirement: Solución oculta hasta responder
Antes de que la persona responda, la página no SHALL llevar al navegador qué opciones son correctas ni sus explicaciones. El identificador con el que el navegador nombra cada opción no SHALL depender de si es correcta.

#### Scenario: HTML de un apartado
- **WHEN** se pide el HTML de un apartado que la persona no ha respondido
- **THEN** no contiene las explicaciones de las opciones ni qué opción es correcta

#### Scenario: HTML de un repaso
- **WHEN** se pide el HTML del repaso de una unidad
- **THEN** no contiene las explicaciones de las opciones ni qué opción es correcta
