# Delta de la spec

## MODIFIED Requirements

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
