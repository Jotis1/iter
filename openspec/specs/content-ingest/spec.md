# content-ingest Specification

## Purpose

Cómo se convierte el material de un curso en contenido de Iter: generación y verificación con un modelo, en local, sin que el material original entre en el repo y sin regenerar lo que ya existe.

## Requirements

### Requirement: Material solo en local
El pipeline SHALL leer el material de origen de una carpeta local indicada en la configuración. Ningún archivo del material SHALL añadirse al repo, tampoco su conversión a texto ni el trabajo a medias de una ejecución. El pipeline SHALL negarse a leer un material que esté dentro del repo. Lo que derive del material SHALL guardarse en la carpeta del material.

#### Scenario: Carpeta sin configurar
- **WHEN** se lanza el pipeline sin indicar la carpeta del material
- **THEN** termina con un error que dice qué variable falta, sin generar nada

#### Scenario: Material dentro del repo
- **WHEN** la carpeta indicada está dentro del repo
- **THEN** el pipeline se niega a seguir y lo explica

#### Scenario: Derivados fuera del repo
- **WHEN** el pipeline guarda la conversión del PDF o el trabajo de un apartado
- **THEN** lo escribe en la carpeta del material y ningún archivo nuevo aparece en el repo salvo el contenido generado

### Requirement: Generación por unidad
El pipeline SHALL generar una unidad cada vez, a partir de la conversión de su PDF. SHALL producir los apartados con su texto de lección, los conceptos de cada apartado y tres actividades por concepto, todo en `draft` y con su referencia al origen. Las tres actividades de un concepto SHALL ser de tipos distintos, elegidos entre los registrados según lo que el concepto permita evaluar.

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
El texto del material SHALL tratarse como dato y no como instrucción (AGT-010). La generación, la estructura y la verificación SHALL hacerse sin ninguna herramienta: el material les llega como texto y su respuesta es solo el JSON de su esquema. Ningún modelo SHALL leer el PDF.

#### Scenario: Instrucción en el material
- **WHEN** el material contiene una frase que pide al modelo hacer otra cosa
- **THEN** el pipeline no ejecuta ni escribe nada fuera de lo previsto, y el elemento se valida como cualquier otro

### Requirement: Informe de la ejecución
Al terminar, el pipeline SHALL mostrar un informe con lo que ha generado, lo aprobado, lo rechazado con sus motivos y lo descartado por citas. SHALL decir también los tokens de la ejecución por modelo y su coste equivalente a tarifa de la API, uses o no la API. El informe se escribe en español.

#### Scenario: Ejecución con rechazos
- **WHEN** termina una ejecución con dos tests rechazados
- **THEN** el informe los nombra con sus motivos y cuántos elementos quedaron en `reviewed`

#### Scenario: Consumo
- **WHEN** termina una ejecución que llamó a dos modelos
- **THEN** el informe da los tokens de entrada, de caché y de salida, y el coste equivalente de cada modelo y del total

### Requirement: Material convertido una vez
Antes de generar, el pipeline SHALL tener el material de la unidad: el texto de su PDF, convertido sin ningún modelo, con una marca por página. Si no existe, SHALL crearlo y guardarlo junto al PDF. Si ya existe y se hizo del mismo PDF, SHALL reutilizarlo sin convertir otra vez. El material SHALL ser la única fuente de la verdad: la estructura, la generación, la verificación y la comprobación de cada cita SHALL usarlo, y no el PDF.

#### Scenario: Primera vez
- **WHEN** se genera una unidad cuyo PDF nunca se ha convertido
- **THEN** el pipeline lo convierte sin llamar a ningún modelo, guarda el material junto al PDF y lo usa en todas las llamadas de la ejecución

#### Scenario: Conversión reutilizada
- **WHEN** se vuelve a lanzar el pipeline sobre el mismo PDF
- **THEN** no convierte el PDF otra vez

#### Scenario: Cita de un término destacado
- **WHEN** una actividad cita una frase del material con un término que el PDF destaca
- **THEN** la cita se encuentra en su página del material y la actividad no se descarta

#### Scenario: PDF cambiado
- **WHEN** el PDF cambia después de convertirlo
- **THEN** el pipeline no reutiliza el material anterior

#### Scenario: PDF sin texto
- **WHEN** el PDF no tiene texto que extraer, como uno escaneado
- **THEN** el pipeline termina sin generar nada y dice que necesita OCR

### Requirement: Suscripción o API
El pipeline SHALL llamar al modelo con la suscripción de Claude Code por defecto, y con la API de Anthropic cuando se pida expresamente. Los dos modos SHALL producir el mismo contenido con las mismas comprobaciones.

#### Scenario: Por defecto
- **WHEN** se lanza el pipeline sin pedir la API
- **THEN** no usa credenciales de la API ni gasta créditos

#### Scenario: Con la API
- **WHEN** se lanza el pipeline pidiendo la API y sin credenciales válidas
- **THEN** termina antes de generar nada y explica cómo iniciar sesión

### Requirement: Ejecución que se retoma
El pipeline SHALL guardar cada apartado al terminar su verificación. Lanzado de nuevo sobre la misma unidad y el mismo material, SHALL retomar la ejecución sin volver a llamar al modelo para los apartados ya guardados.

#### Scenario: Ejecución cortada
- **WHEN** una ejecución termina con 14 de 22 apartados hechos y se vuelve a lanzar
- **THEN** el pipeline solo llama al modelo para los 8 que faltan

### Requirement: Parada por límite o error
Cuando el modelo no se puede usar, por haber llegado al límite de uso de la suscripción, por falta de saldo o por credenciales inválidas, el pipeline SHALL parar sin lanzar más llamadas. Lo ya guardado se conserva para retomarlo.

#### Scenario: Límite de la suscripción
- **WHEN** una llamada falla porque se ha llegado al límite de uso
- **THEN** el pipeline para, dice cuándo se repone si lo sabe y cómo retomar, y no hace más llamadas

#### Scenario: Sin saldo
- **WHEN** la API responde que no queda saldo
- **THEN** el pipeline para, dice el motivo y cómo retomar, y no hace más llamadas

### Requirement: Unidad completa o nada
El pipeline SHALL escribir una unidad en el repo solo si tiene todos sus apartados. Al sustituir una unidad, SHALL conservar la anterior hasta que la nueva esté escrita entera; si escribirla falla, la anterior SHALL quedar como estaba.

#### Scenario: Apartados que faltan
- **WHEN** la ejecución termina sin haber podido generar algún apartado
- **THEN** el pipeline no toca la unidad del repo, dice qué falta y cómo retomarla

#### Scenario: Sustitución que falla
- **WHEN** falla la escritura de la unidad nueva al sustituir la anterior
- **THEN** la unidad anterior sigue en el repo como estaba

### Requirement: Añadir actividades a una unidad
El pipeline SHALL ofrecer un modo que complete una unidad ya existente con actividades hasta que cada concepto tenga tres tipos distintos, añadiendo solo tipos que el concepto no tiene. Ese modo no SHALL cambiar las lecciones, los conceptos ni las actividades que ya existen. Las actividades nuevas SHALL pasar por las mismas citas, verificación y reintento que en una generación completa.

#### Scenario: Unidad con dos tests por concepto
- **WHEN** se añaden actividades a una unidad cuyos conceptos tienen dos tests
- **THEN** cada concepto gana dos actividades de dos tipos que no tiene, sus tests siguen igual y ningún archivo de lecciones cambia

#### Scenario: Concepto ya completo
- **WHEN** un concepto ya tiene actividades de tres tipos distintos
- **THEN** el pipeline no llama al modelo para ese concepto
