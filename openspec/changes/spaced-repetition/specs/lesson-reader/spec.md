# Spec Delta

## MODIFIED Requirements

### Requirement: Índice de la unidad
Cada unidad publicada SHALL tener una página con su título y el índice de sus apartados publicados. El índice SHALL mostrar los subapartados dentro de su apartado padre, con la numeración del material, y cada apartado SHALL enlazar a su página. Encima del índice, la página SHALL decir cuántos conceptos de la unidad tocan hoy y enlazar a su repaso cuando haya alguno.

#### Scenario: Subapartados en el índice
- **WHEN** una persona abre el índice de la unidad 1 de CIS
- **THEN** ve el apartado 2.1.1 dentro del 2.1, y el 2.1 dentro del 2

#### Scenario: Unidad sin nada que repasar
- **WHEN** a una persona no le toca hoy ningún concepto de la unidad
- **THEN** el índice no enlaza al repaso
