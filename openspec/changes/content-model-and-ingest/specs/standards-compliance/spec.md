# Spec Delta

## MODIFIED Requirements

### Requirement: Todo entra por PR con la puerta en verde
La rama `main` SHALL aceptar cambios solo por PR, y el único check obligatorio SHALL ser el job puerta «CI» (GIT-004, INT-003). La puerta SHALL fallar si falla, se cancela o no corre un job de código que tenía que correr. Un agente SHALL fusionar una PR solo con permiso expreso de la persona responsable para esa PR (AGT-007).

#### Scenario: Un job de código falla
- **WHEN** en una PR falla el job de comprobaciones
- **THEN** la puerta «CI» falla y nombra ese job

#### Scenario: Un job se salta porque falló otro
- **WHEN** un job de código se salta porque falló otro del que depende
- **THEN** la puerta «CI» falla, aunque GitHub dé por bueno el salto
