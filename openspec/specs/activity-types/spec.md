# activity-types Specification

## Purpose

El contrato que cumple cada tipo de actividad de Iter, para que añadir uno nuevo no toque el resto, y el primer tipo: el test.

## Requirements

### Requirement: Contrato de un tipo de actividad
Cada tipo de actividad SHALL ser un módulo propio con un identificador. SHALL traer cuatro piezas: el esquema de sus datos, las instrucciones de generación, las reglas de validación y la rúbrica de verificación. El renderizado se añadirá al contrato con el lector.

#### Scenario: Tipo incompleto
- **WHEN** un tipo de actividad no trae su rúbrica de verificación
- **THEN** los tipos no compilan o sus tests fallan, nombrando el tipo y la pieza que falta

### Requirement: Registro de tipos
Los tipos de actividad SHALL registrarse en un único sitio. Añadir un tipo SHALL consistir en crear su módulo y registrarlo, sin cambiar el modelo de contenido, el pipeline ni la carga.

#### Scenario: Tipo desconocido
- **WHEN** un archivo de contenido trae una actividad de un tipo que no está registrado
- **THEN** la validación falla y nombra el tipo y el archivo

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
