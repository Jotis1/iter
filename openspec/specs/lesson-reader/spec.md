# lesson-reader Specification

## Purpose

Cómo se recorre y se lee en Iter el contenido publicado: las páginas de curso, unidad y apartado, el texto de la lección, el orden de los apartados, la navegación entre ellos y qué pasa con lo que se retira.

## Requirements

### Requirement: Página de curso
Cada curso publicado SHALL tener una página con su título y sus módulos publicados, en su orden. Cada módulo SHALL listar sus unidades publicadas, en su orden, con su número, su título y un enlace a la unidad.

#### Scenario: Abrir un curso
- **WHEN** una persona con sesión abre `/courses/integracion-social`
- **THEN** ve el título del curso, el módulo CIS y, dentro, la unidad 1 «La dinámica social» con su enlace

#### Scenario: Curso que no existe
- **WHEN** una persona con sesión abre `/courses/no-existe`
- **THEN** recibe el 404 de Iter

### Requirement: Índice de la unidad
Cada unidad publicada SHALL tener una página con su título y el índice de sus apartados publicados. El índice SHALL mostrar los subapartados dentro de su apartado padre, con la numeración del material, y cada apartado SHALL enlazar a su página. Encima del índice, la página SHALL decir cuántos conceptos de la unidad tocan hoy y enlazar a su repaso cuando haya alguno.

#### Scenario: Subapartados en el índice
- **WHEN** una persona abre el índice de la unidad 1 de CIS
- **THEN** ve el apartado 2.1.1 dentro del 2.1, y el 2.1 dentro del 2

#### Scenario: Unidad sin nada que repasar
- **WHEN** a una persona no le toca hoy ningún concepto de la unidad
- **THEN** el índice no enlaza al repaso

### Requirement: Orden de lectura
Los apartados de una unidad SHALL leerse en el orden del material: cada apartado padre antes de sus hijos, y los hermanos por su orden. Ese orden SHALL ser el del índice y el de los enlaces de anterior y siguiente.

#### Scenario: Del padre al primer hijo
- **WHEN** una persona termina el apartado 2 y pulsa «Siguiente»
- **THEN** llega al apartado 2.1

#### Scenario: Del último hijo al siguiente padre
- **WHEN** una persona está en el último subapartado del apartado 1 y pulsa «Siguiente»
- **THEN** llega al apartado 2

### Requirement: Página de un apartado
Cada apartado publicado SHALL tener una página con su número y título como único `h1`, su texto de lección y, debajo, sus actividades. La página SHALL llevar migas de pan hasta la unidad y enlaces al apartado anterior y al siguiente de la unidad, cuando los haya.

#### Scenario: Primer apartado
- **WHEN** una persona abre el primer apartado de una unidad
- **THEN** ve las migas hasta la unidad y el enlace al siguiente apartado, y no ve enlace al anterior

#### Scenario: Apartado que no existe
- **WHEN** una persona abre la dirección de un apartado que no existe en esa unidad
- **THEN** recibe el 404 de Iter

### Requirement: Texto de la lección
El texto de la lección SHALL pintarse desde su Markdown con su estructura: párrafos, títulos, listas, negritas y cursivas. Los títulos del texto SHALL quedar por debajo del `h1` de la página, sin saltar niveles. La página no SHALL ejecutar ni pintar HTML que venga dentro del texto.

#### Scenario: Títulos del texto
- **WHEN** el texto de un apartado trae un título `##`
- **THEN** la página lo pinta como `h2` bajo el `h1` del apartado

#### Scenario: Lista numerada
- **WHEN** el texto de un apartado trae una lista numerada
- **THEN** la página la pinta como lista ordenada, con sus negritas

### Requirement: Actividades del apartado
Debajo del texto, la página SHALL mostrar las actividades publicadas de los conceptos publicados del apartado, ordenadas por el orden del concepto y, dentro de cada concepto, por el de la actividad.

#### Scenario: Orden de los tests
- **WHEN** un apartado tiene dos conceptos y el primero tiene dos tests
- **THEN** la página muestra primero los dos tests del primer concepto y después los del segundo

### Requirement: Contenido retirado o en borrador
Lo retirado y lo que nunca se publicó no SHALL verse en ninguna página: ni en las listas, ni en el índice, ni en la navegación, ni en su propia dirección.

#### Scenario: Apartado retirado
- **WHEN** una persona abre la dirección de un apartado que se ha retirado
- **THEN** recibe el 404 de Iter, y el apartado no aparece en el índice de su unidad

#### Scenario: Test retirado
- **WHEN** se retira un test de un apartado
- **THEN** la página del apartado ya no lo muestra
