# course-content Specification

## Purpose

Qué es el contenido de Iter y cómo llega a la base de datos: la jerarquía de curso a apartado, los conceptos, las referencias al material de origen, los estados de revisión, los archivos del repo, su validación y la carga de lo publicado.

## Requirements

### Requirement: Jerarquía del contenido
El contenido SHALL organizarse en curso > módulo > unidad > apartado. Un apartado SHALL poder tener subapartados, con la numeración del material (por ejemplo 2.1.1). Cada nivel SHALL tener un identificador estable y legible y un orden dentro de su padre.

#### Scenario: Subapartado
- **WHEN** el material trae el apartado 2.1.1 dentro del 2.1
- **THEN** el contenido tiene el apartado 2.1.1 como hijo del 2.1, en su orden

#### Scenario: Identificador repetido
- **WHEN** dos unidades del mismo módulo tienen el mismo identificador
- **THEN** la validación falla y nombra los dos archivos

### Requirement: Texto de la lección
Cada apartado SHALL llevar su texto de lección: un texto explicativo en Markdown, reescrito a partir del material y no copiado. El texto SHALL presentar los conceptos del apartado.

#### Scenario: Apartado sin texto
- **WHEN** un apartado no tiene texto de lección
- **THEN** la validación falla y nombra el archivo

### Requirement: Conceptos
Un concepto SHALL ser una idea atómica con un nombre, una definición breve y el apartado al que pertenece. Las actividades SHALL colgar de un concepto, no del apartado.

#### Scenario: Actividad sin concepto
- **WHEN** una actividad no está dentro de un concepto
- **THEN** la validación falla

### Requirement: Referencia al origen
Cada apartado, concepto y actividad SHALL guardar de dónde sale: archivo del material, página y hash SHA-256 de la cita normalizada. El texto original de la cita no SHALL guardarse en el repo ni en la base de datos.

#### Scenario: Elemento sin referencia
- **WHEN** un concepto no tiene referencia al origen
- **THEN** la validación falla y nombra el concepto

#### Scenario: Cita en claro
- **WHEN** un archivo de contenido trae una cita literal del material en un campo de referencia
- **THEN** la validación falla: la referencia solo admite archivo, página y hash

### Requirement: Estados de revisión
Cada apartado, concepto y actividad SHALL tener un estado: `draft`, `reviewed` o `published`. Solo el verificador SHALL pasar algo de `draft` a `reviewed`, salvo en una PR de correcciones que pide la persona responsable: en ella, lo que ella ha resuelto o confirmado SHALL pasar a `reviewed` marcado como revisado por la persona. Lo rechazado SHALL quedarse en `draft` con los motivos del rechazo.

#### Scenario: Rechazo con motivos
- **WHEN** el verificador rechaza un test dos veces
- **THEN** el test queda en `draft` con los motivos del último rechazo en su archivo

#### Scenario: Corrección de la persona responsable
- **WHEN** la persona responsable resuelve un concepto que estaba en `draft` y pide corregirlo en una PR
- **THEN** el concepto pasa a `reviewed` con un veredicto aprobado y marcado como revisado por la persona, sin los motivos del rechazo anterior

#### Scenario: Revisado sin aprobación
- **WHEN** un elemento está en `reviewed` sin un veredicto aprobado, ni del verificador ni de la persona
- **THEN** la validación falla y nombra el archivo y el campo `review`

#### Scenario: La persona no rechaza
- **WHEN** un elemento trae un veredicto de rechazo marcado como de la persona
- **THEN** la validación falla: lo que la persona no aprueba se deja en `draft` o se quita

### Requirement: Publicación al fusionar
Lo que está en `reviewed` en `main` SHALL considerarse publicado: la fusión de la PR es la revisión humana. Lo que está en `draft` no SHALL llegar nunca a la base de datos.

#### Scenario: Borrador en main
- **WHEN** `main` tiene un concepto en `draft`
- **THEN** la carga no lo escribe y la app no lo ve

### Requirement: Archivos de contenido
El contenido SHALL vivir en el repo en archivos de texto: uno Markdown con frontmatter por apartado y uno YAML por concepto, con sus actividades. Curso, módulo y unidad SHALL describirse con su propio archivo de metadatos.

#### Scenario: Revisión en el diff
- **WHEN** una PR añade una unidad
- **THEN** cada apartado y cada concepto se revisa como un archivo propio en el diff

### Requirement: Validación en el CI
El CI SHALL validar todos los archivos de contenido contra sus esquemas y las reglas de cada tipo de actividad, y SHALL fallar nombrando el archivo y el campo. La validación no SHALL necesitar el material de origen ni llamar a ningún modelo.

#### Scenario: Campo que falta
- **WHEN** una PR trae un concepto sin definición
- **THEN** el CI falla y nombra el archivo y el campo

#### Scenario: Sin material
- **WHEN** el CI valida el contenido
- **THEN** no lee ningún archivo fuera del repo

### Requirement: Carga idempotente en el despliegue
Cada despliegue SHALL sincronizar la base de datos con lo publicado en el repo después de aplicar las migraciones. Si el contenido no ha cambiado, cargarlo otra vez SHALL dejar la base de datos igual. Lo que deja de estar publicado SHALL dejar de estar visible.

#### Scenario: Sin cambios
- **WHEN** se despliega dos veces el mismo contenido
- **THEN** la base de datos queda igual tras el segundo despliegue

#### Scenario: Concepto retirado
- **WHEN** una PR borra un concepto publicado y se fusiona
- **THEN** tras el despliegue ese concepto ya no está visible

#### Scenario: Contenido inválido
- **WHEN** el contenido no pasa la validación durante el build
- **THEN** el despliegue falla y la base de datos no cambia
