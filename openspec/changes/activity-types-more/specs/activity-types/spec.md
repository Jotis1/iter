# Spec Delta

## ADDED Requirements

### Requirement: Verdadero o falso
El tipo `true-false` SHALL ser una afirmación sobre el concepto, si es verdadera o falsa y una explicación de por qué. La afirmación SHALL poder juzgarse sin ver el texto de la lección delante.

#### Scenario: Sin explicación
- **WHEN** un verdadero o falso no trae explicación
- **THEN** la validación falla y nombra la actividad y el campo

### Requirement: Rúbrica del verdadero o falso
La rúbrica SHALL pedir al verificador que compruebe que el valor de verdad es el que dice el material, que una afirmación falsa lo es claramente según el material y no por un matiz, que evalúa el concepto del que cuelga y que no copia una autoevaluación del material.

#### Scenario: Falsa por un matiz
- **WHEN** el verificador encuentra una afirmación marcada como falsa solo porque cambia una palabra secundaria
- **THEN** la rechaza y lo dice en los motivos

### Requirement: Responder y corregir un verdadero o falso
Un verdadero o falso SHALL responderse eligiendo «Verdadero» o «Falso» y pulsando «Comprobar», que no SHALL enviar nada sin elección. SHALL acertar si la elección coincide con el valor de verdad. Al corregir, SHALL mostrarse si acertó, cuál era la respuesta y la explicación, y SHALL poder responderse otra vez.

#### Scenario: Fallo
- **WHEN** una persona responde «Verdadero» a una afirmación falsa
- **THEN** la respuesta cuenta como fallo y ve que era falsa y por qué

### Requirement: Emparejar
El tipo `matching` SHALL ser una instrucción y entre 3 y 6 parejas, cada una con un elemento de la izquierda y el suyo de la derecha, más una explicación. Ningún texto SHALL repetirse dentro de su lado.

#### Scenario: Pocas parejas
- **WHEN** un emparejar trae 2 parejas
- **THEN** la validación falla y nombra la actividad

#### Scenario: Lado repetido
- **WHEN** dos parejas tienen el mismo texto a la derecha
- **THEN** la validación falla y nombra la actividad y la pareja

### Requirement: Rúbrica del emparejar
La rúbrica SHALL pedir al verificador que compruebe que cada pareja es correcta según el material, que ningún elemento de la izquierda encaja también con otro de la derecha y que las parejas evalúan el concepto del que cuelgan.

#### Scenario: Pareja ambigua
- **WHEN** un elemento de la izquierda podría emparejarse con dos de la derecha según el material
- **THEN** el verificador rechaza la actividad y lo dice en los motivos

### Requirement: Responder y corregir un emparejar
Un emparejar SHALL enseñar la izquierda y, para cada elemento, un desplegable con los de la derecha en orden barajado. «Comprobar» no SHALL enviar nada hasta que cada elemento tenga uno elegido. SHALL acertar solo si todas las parejas son correctas. Al corregir, SHALL marcarse cada pareja como bien o mal, enseñar la correcta de las que fallaron y la explicación.

#### Scenario: Una pareja mal
- **WHEN** una persona acierta dos parejas de tres y falla una
- **THEN** la respuesta cuenta como fallo, y ve las dos bien, la mal con su pareja correcta y la explicación

#### Scenario: Sin terminar
- **WHEN** una persona ha elegido pareja para dos elementos de tres
- **THEN** «Comprobar» no envía nada

### Requirement: Ordenar
El tipo `ordering` SHALL ser una instrucción, entre 3 y 6 elementos en su orden correcto y una explicación. Ningún elemento SHALL repetirse.

#### Scenario: Elementos repetidos
- **WHEN** dos elementos de un ordenar tienen el mismo texto
- **THEN** la validación falla y nombra la actividad y el elemento

### Requirement: Rúbrica del ordenar
La rúbrica SHALL pedir al verificador que compruebe que el material establece ese orden, que hay un solo orden correcto y que los elementos evalúan el concepto del que cuelgan.

#### Scenario: Orden que el material no da
- **WHEN** el material enumera unos elementos sin decir en qué orden van
- **THEN** el verificador rechaza la actividad y lo dice en los motivos

### Requirement: Responder y corregir un ordenar
Un ordenar SHALL enseñar sus elementos en un orden barajado distinto del correcto, cada uno con botones para subirlo y bajarlo, y «Comprobar». Cada movimiento SHALL anunciarse a los lectores de pantalla. SHALL acertar solo si el orden entero es el correcto. Al corregir, SHALL marcarse cada posición como bien o mal, enseñar el orden correcto y la explicación.

#### Scenario: Orden barajado
- **WHEN** una persona abre un ordenar
- **THEN** los elementos no salen en el orden correcto

#### Scenario: Mover con el teclado
- **WHEN** una persona baja el primer elemento con el teclado
- **THEN** pasa al segundo lugar, el foco sigue en él y se anuncia su nueva posición

### Requirement: Completar huecos
El tipo `gaps` SHALL ser un texto corto con entre 1 y 3 huecos numerados, la palabra o expresión correcta de cada hueco, entre 2 y 3 distractores y una explicación. Cada hueco SHALL aparecer una sola vez en el texto y ninguna palabra del banco SHALL repetirse.

#### Scenario: Hueco que falta en el texto
- **WHEN** una actividad declara dos huecos y su texto solo marca uno
- **THEN** la validación falla y nombra la actividad y el hueco

#### Scenario: Distractor que repite una correcta
- **WHEN** un distractor tiene el mismo texto que la palabra de un hueco
- **THEN** la validación falla y nombra la actividad y el distractor

### Requirement: Rúbrica de completar huecos
La rúbrica SHALL pedir al verificador que compruebe que cada palabra correcta lo es según el material, que ningún distractor encaja también en un hueco, que los distractores son plausibles y que el texto no copia literalmente el material ni una autoevaluación.

#### Scenario: Distractor que también vale
- **WHEN** un distractor completa un hueco con una frase igual de correcta según el material
- **THEN** el verificador rechaza la actividad y lo dice en los motivos

### Requirement: Responder y corregir completar huecos
Completar huecos SHALL enseñar el texto con un desplegable en cada hueco, todos con el mismo banco de palabras en orden barajado. «Comprobar» no SHALL enviar nada hasta que cada hueco tenga una palabra. SHALL acertar solo si todos los huecos son correctos. Al corregir, SHALL marcarse cada hueco como bien o mal, enseñar la palabra correcta de los que fallaron y la explicación.

#### Scenario: Un hueco mal
- **WHEN** una persona completa bien un hueco de dos y mal el otro
- **THEN** la respuesta cuenta como fallo, y ve el hueco bien, el mal con su palabra correcta y la explicación

#### Scenario: Huecos con el teclado
- **WHEN** una persona responde completar huecos solo con el teclado
- **THEN** puede elegir la palabra de cada hueco, comprobar y volver a responder, y el resultado se anuncia a los lectores de pantalla

### Requirement: Respuestas inválidas en todos los tipos
El servidor SHALL rechazar, sin guardar nada, una respuesta que no encaje con su actividad: un verdadero o falso sin elección, un emparejar que no cubre cada elemento una vez, un orden que no es una permutación de los elementos o un hueco con una palabra que no está en el banco.

#### Scenario: Orden incompleto
- **WHEN** llega al servidor una respuesta a un ordenar de 4 elementos que solo trae 3
- **THEN** Iter la rechaza y no guarda nada

## MODIFIED Requirements

### Requirement: Solución oculta hasta responder
Antes de que la persona responda, la página no SHALL llevar al navegador nada que revele la solución de ninguna actividad: qué opciones son correctas, si una afirmación es verdadera, qué pareja va con cuál, el orden correcto, qué palabra va en cada hueco ni las explicaciones. El identificador con el que el navegador nombra cada pieza no SHALL depender de si es correcta ni de su lugar en la solución.

#### Scenario: HTML de un apartado
- **WHEN** se pide el HTML de un apartado que la persona no ha respondido
- **THEN** no contiene las explicaciones de las opciones ni qué opción es correcta

#### Scenario: HTML de un repaso
- **WHEN** se pide el HTML del repaso de una unidad
- **THEN** no contiene las explicaciones de las opciones ni qué opción es correcta

#### Scenario: HTML con los tipos nuevos
- **WHEN** se pide el HTML de un apartado con un verdadero o falso, un emparejar, un ordenar y un completar huecos sin responder
- **THEN** no contiene sus explicaciones, ni el valor de verdad, ni qué elemento de la derecha va con cada uno de la izquierda, ni el orden correcto, ni qué palabra va en cada hueco
