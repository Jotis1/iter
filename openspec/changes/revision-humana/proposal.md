# Propuesta

## Por qué

La persona responsable ha resuelto en el chat las dudas de las unidades 1 a 4 de CIS: tablas mal leídas, conceptos que son listas, actividades repetidas... Las correcciones deben publicarse, pero hoy no hay forma de hacerlo. La spec `course-content` dice que solo el verificador pasa algo a `reviewed`, y la validación exige `review.verdict: approved` en todo lo que está en `reviewed`. Para cumplirla habría que escribir un veredicto del verificador que no ha existido, y que el archivo mintiera sobre quién lo aprobó. La otra salida, volver a verificarlo con la ingesta, gasta cuota de la suscripción para algo que la persona responsable ya ha revisado.

## Qué cambia

- `review` admite un campo opcional `by`, que vale `verifier` (si no se pone, se entiende este) o `person`. `by: person` marca lo que la persona responsable ha corregido o confirmado.
- La validación acepta `reviewed` con `verdict: approved`, venga del verificador o de la persona. `by: person` solo vale con `approved`: si la persona rechaza algo, lo deja en `draft` o lo quita.
- La spec `course-content` admite que, en una PR de correcciones que pide la persona responsable, el agente pase a `reviewed` con `by: person` lo que ella ha resuelto. La revisión de esa PR es la revisión humana.
- El README del contenido y AGENTS.md explican el campo y cuándo se usa.
- La ingesta no cambia: sigue escribiendo el veredicto del verificador sin `by`. Los archivos que ya existen no cambian.

## Capacidades

### Capacidades nuevas

Ninguna.

### Capacidades modificadas

- `course-content`: el requisito «Estados de revisión» admite la revisión de la persona responsable, además de la del verificador.

## Impacto

- `packages/content/src/schemas.ts` (`reviewSchema`) y `packages/content/src/load.ts` (`checkReview`), con sus tests en `packages/content/test/load.test.ts`.
- `apps/web/content/README.md` y `AGENTS.md`.
- Las correcciones de CIS 1 a 4, en la misma rama (`fix/cis-dudas`), pasan a usar `by: person` en lo corregido a mano.
- Sin cambios en la base de datos ni en la app: `review` no se carga, solo se valida.
