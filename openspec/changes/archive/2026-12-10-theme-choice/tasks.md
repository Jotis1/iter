# Tasks

## 1. Comprobar el teclado en el pie del menú

- [x] 1.1 Prueba rápida, sin quedarse en la rama: poner en el `footer` del desplegable de la cuenta un `ButtonGroup` de prueba y un e2e que abre el menú con el teclado e intenta llegar a sus botones y pulsarlos. Antes de escribir, buscar en el MCP de Regula `ButtonGroup` y `Dropdown` por si hay notas sobre el foco en el pie. Verificar: el e2e pasa, o falla. Si falla, se para y se avisa al responsable con la reserva de la decisión 3 del diseño, antes de seguir. Resultado: la prueba se hizo con la fila de verdad y su e2e («the theme is chosen with the keyboard alone»); Tab pasa del menú a los botones del pie sin cerrarlo, así que no hace falta la reserva.

## 2. Tema antes de pintar y módulo del tema

- [x] 2.1 `public/theme-init.js` con la clave `iter-tema`, los valores `claro` y `oscuro`, `data-tema` en `<html>` y el seguimiento del sistema mientras la elección sea `sistema` (design, decisión 1); cambiar la clave en `e2e/a11y.ts` y `e2e/csp.spec.ts`. Verificar: los e2e de la CSP y de axe en los dos temas siguen en verde.
- [x] 2.2 `src/features/theme/theme.ts`, con `ThemeChoice`, `themeChoice`, `setTheme` y `onThemeChange`, y el hook `useTheme` (design, decisión 2). Verificar: `bun run typecheck` y `bun run lint` en verde; el comportamiento lo cubren los e2e del grupo 3.

## 3. Fila «Tema» en el desplegable de la cuenta

- [x] 3.1 Textos «Tema», «Sistema», «Claro» y «Oscuro» en `es.ts` (LOC-003), y la fila en `AccountMenu`: `footer` con la etiqueta y el `ButtonGroup` `sm` de solo icono (design, decisiones 3 y 4). `AppShell` le pasa los textos. Verificar: `check:dev` en verde.
- [x] 3.2 `e2e/theme.spec.ts` con los escenarios de la spec: «Elegir oscuro», «Elegir con el teclado», «Primera visita», «Recargar», «Sistema que cambia», «Elección fija y sistema que cambia», «Página sin sesión» y «axe con el desplegable abierto», en los dos temas. Verificar: `bun run --cwd apps/web test:e2e` en verde.

## 4. Documentación y cierre

- [x] 4.1 En `AGENTS.md`, una línea sobre el tema: la clave, dónde está el control y que lo aplica `theme-init.js` antes de pintar. En la memoria de pendientes, la propuesta a Regula de un selector de tema compartido. Verificar: `check:dev` en verde. Además, `apps/web/AGENTS.md` lo reescribe `next dev` con sus rayas, así que la comprobación de tipografía (LNG-005) lo deja fuera, como lo generado.
- [x] 4.2 Pasar en local `lint`, `typecheck`, `test`, `test:db`, `test:e2e`, `check:dev`, `check:ci`, `check:weight`, `check:audit`, `test:lighthouse` y `openspec validate --strict`; subir la rama y abrir la PR con «CI» en verde. Verificar: enlace a la PR con los checks en verde. Resultado: https://github.com/Jotis1/iter/pull/8, con «CI» en verde.
- [x] 4.3 Comprobar en local, con la sesión de `localhost`, que el tema se elige desde el desplegable, que se recuerda al recargar y que «Sistema» sigue al sistema. Verificar: nota en la PR. Resultado: el responsable lo probó en local y funciona.

## Workflow follow-up

- Archivar el cambio como primer commit de la rama del cambio siguiente (tipos de actividad), sin PR propia.
