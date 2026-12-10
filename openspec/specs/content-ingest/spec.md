# content-ingest Specification

## Purpose

Cómo se convierte el material de un curso en contenido de Iter: generación y verificación con un modelo, en local, sin que el material original entre en el repo y sin regenerar lo que ya existe.

## Requirements

### Requirement: Material solo en local
El pipeline SHALL leer el material de origen de una carpeta local indicada en la configuración. Ningún archivo del material SHALL añadirse al repo, y el pipeline SHALL negarse a leer un material que esté dentro del repo.

#### Scenario: Carpeta sin configurar
- **WHEN** se lanza el pipeline sin indicar la carpeta del material
- **THEN** termina con un error que dice qué variable falta, sin generar nada

#### Scenario: Material dentro del repo
- **WHEN** la carpeta indicada está dentro del repo
- **THEN** el pipeline se niega a seguir y lo explica

### Requirement: Generación por unidad
El pipeline SHALL generar una unidad cada vez, a partir de su PDF. SHALL producir los apartados con su texto de lección, los conceptos de cada apartado y tres actividades por concepto, todo en `draft` y con su referencia al origen. Las tres actividades de un concepto SHALL ser de tipos distintos, elegidos entre los registrados según lo que el concepto permita evaluar.

#### Scenario: Unidad generada
- **WHEN** se genera la unidad 1 del módulo CIS
- **THEN** aparecen sus apartados, conceptos y actividades como archivos de contenido en `draft`

#### Scenario: Tipos distintos
- **WHEN** el modelo devuelve dos actividades del mismo tipo para un concepto
- **THEN** el pipeline guarda la primera, descarta la otra como descarta un elemento con una cita que no aparece, y lo dice en el informe

### Requirement: Citas comprobadas
Antes de guardar una referencia, el pipeline SHALL comprobar que la cita que da el modelo aparece en la página indicada del material, con el texto normalizado. Solo entonces SHALL guardar su hash. Una cita que no aparece SHALL descartar el elemento que la usa.

#### Scenario: Cita inventada
- **WHEN** el modelo da como cita una frase que no está en la página indicada
- **THEN** el elemento se descarta y el informe del pipeline lo cuenta

### Requirement: Verificación con contexto limpio
Cada apartado, concepto y actividad SHALL pasar por un verificador que solo recibe el material de la unidad, lo generado que verifica y las rúbricas de sus tipos. El verificador no SHALL ver el razonamiento ni la conversación de la generación. SHALL dar un veredicto por elemento: si aprueba, el elemento pasa a `reviewed`; si rechaza, SHALL dar sus motivos.

#### Scenario: Aprobado
- **WHEN** el verificador aprueba un concepto
- **THEN** el concepto pasa a `reviewed`

### Requirement: Un reintento
Un elemento rechazado SHALL regenerarse una sola vez, con los motivos del rechazo, y volver a verificarse. Si se rechaza otra vez, SHALL quedarse en `draft` con los motivos del segundo rechazo.

#### Scenario: Segundo rechazo
- **WHEN** un test se rechaza, se regenera y se vuelve a rechazar
- **THEN** queda en `draft` con los motivos y el pipeline no lo reintenta más

### Requirement: Ingesta incremental
Lanzar el pipeline sobre una unidad nueva no SHALL regenerar ni volver a verificar el contenido de otras unidades. Lanzarlo sobre una unidad que ya existe SHALL pedir confirmación explícita antes de sustituir nada.

#### Scenario: Unidad nueva
- **WHEN** se genera la unidad 2 con la unidad 1 ya en el repo
- **THEN** ningún archivo de la unidad 1 cambia

#### Scenario: Unidad existente
- **WHEN** se lanza el pipeline sobre la unidad 1, que ya existe, sin la opción de sustituir
- **THEN** el pipeline se niega y explica cómo sustituirla

### Requirement: Material como dato
El texto del material SHALL tratarse como dato y no como instrucción (AGT-010). La generación y la verificación SHALL hacerse sin herramientas que escriban, ejecuten o accedan a la red. Solo podrán leer el material.

#### Scenario: Instrucción en el material
- **WHEN** el material contiene una frase que pide al modelo hacer otra cosa
- **THEN** el pipeline no ejecuta ni escribe nada fuera de lo previsto, y el elemento se valida como cualquier otro

### Requirement: Informe de la ejecución
Al terminar, el pipeline SHALL mostrar un informe con lo que ha generado, lo aprobado, lo rechazado con sus motivos y lo descartado por citas. El informe se escribe en español.

#### Scenario: Ejecución con rechazos
- **WHEN** termina una ejecución con dos tests rechazados
- **THEN** el informe los nombra con sus motivos y cuántos elementos quedaron en `reviewed`
