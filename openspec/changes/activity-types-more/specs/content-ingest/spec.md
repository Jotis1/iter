# Spec Delta

## MODIFIED Requirements

### Requirement: Generación por unidad
El pipeline SHALL generar una unidad cada vez, a partir de su PDF. SHALL producir los apartados con su texto de lección, los conceptos de cada apartado y tres actividades por concepto, todo en `draft` y con su referencia al origen. Las tres actividades de un concepto SHALL ser de tipos distintos, elegidos entre los registrados según lo que el concepto permita evaluar.

#### Scenario: Unidad generada
- **WHEN** se genera la unidad 1 del módulo CIS
- **THEN** aparecen sus apartados, conceptos y actividades como archivos de contenido en `draft`

#### Scenario: Tipos distintos
- **WHEN** el modelo devuelve dos actividades del mismo tipo para un concepto
- **THEN** el pipeline guarda la primera, descarta la otra como descarta un elemento con una cita que no aparece, y lo dice en el informe
