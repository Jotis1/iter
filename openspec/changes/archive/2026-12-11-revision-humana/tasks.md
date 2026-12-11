# Tareas

## 1. Esquema y validación

- [x] 1.1 `reviewSchema` (`packages/content/src/schemas.ts`): campo opcional `by`, con valor `verifier` o `person`; si no está, el veredicto es del verificador. Actualizar el comentario del tipo.
- [x] 1.2 `checkReview` (`packages/content/src/load.ts`): `by: person` con `verdict: rejected` es un problema en el campo `review.by`. La regla de `reviewed` con `approved` no cambia, venga el veredicto de quien venga.
- [x] 1.3 Tests en `packages/content/test/load.test.ts`: `reviewed` con `approved` y `by: person` valida; `by: person` con `rejected` falla en `review.by`; `reviewed` sin `review` sigue fallando.

## 2. Documentación

- [x] 2.1 README del contenido: el campo `by: person`, cuándo se usa y que `--replace` regenera la unidad y pierde lo corregido a mano.
- [x] 2.2 AGENTS.md: la excepción de la PR de correcciones escribe `review` con `verdict: approved` y `by: person`, en lugar de quitarlo.

## 3. Correcciones de CIS 1 a 4

- [x] 3.1 En la rama `fix/cis-dudas`, lo corregido a mano lleva `review: {verdict: approved, by: person}` en lugar de no llevar `review`.
- [x] 3.2 `bun run test`, `bun run lint`, `bun run typecheck`, `bun test scripts/` y `bun run check:dev` en verde.
- [x] 3.3 PR con las correcciones y el cambio, con la lista de lo resuelto con la persona responsable y la duda de la página 28 de CIS 1. «CI» en verde. La fusión la hace ella, o el agente con su permiso expreso para esta PR.

## Workflow follow-up

- Tras fusionar: archivar como primer commit de la rama siguiente.
