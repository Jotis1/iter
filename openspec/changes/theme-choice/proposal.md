# Proposal

## Why

Iter ya se pinta en claro o en oscuro: `theme-init.js` aplica, antes de pintar, el tema guardado o, si no hay ninguno, el del sistema. Pero no hay ningún control para elegirlo, así que nadie puede guardar uno. Quien estudia de noche con el sistema en claro, o al revés, no tiene cómo cambiarlo.

## What Changes

- **Tres estados: Sistema, Claro y Oscuro,** como en la web de Regula (`apps/docs/src/lib/theme.ts`).
  - «Sistema» no guarda nada y sigue a la preferencia del sistema, también si cambia con la página abierta.
  - «Claro» y «Oscuro» se guardan en el navegador (`localStorage`). No van a la cuenta ni a la base de datos.
- **El control va en el desplegable de la cuenta,** en una fila «Tema» con el `ButtonGroup` de Regula, como la fila «Tema» del menú móvil de Regula. Se elige sin salir de la página y el cambio se ve al momento.
- **Sin sesión** (portada, entrada, privacidad, errores) no hay selector. Esas páginas siguen lo guardado o el sistema.
- **El script de antes de pintar** pasa a seguir el de Regula: además de la clase `dark-mode`, deja la elección en `data-tema` de `<html>`. Cambian la clave y los valores guardados: `iter-tema`, con `claro` u `oscuro`. Hoy nadie tiene nada guardado, porque no había control.
- **Esta rama lleva además** el archivo de `spaced-repetition` y el `apps/web/AGENTS.md` que genera `next dev`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `app-shell`: requisito nuevo «Elegir el tema», con sus estados, dónde está el control, qué pasa sin sesión y que la elección se aplica antes de pintar.

## Impact

- **Código en `apps/web`:**
  - `public/theme-init.js`, con la clave, los valores y `data-tema` nuevos;
  - un módulo `src/features/theme/` con elegir, leer y seguir al sistema, sacado de `lib/theme.ts` de Regula;
  - `AccountMenu`, con la fila «Tema»;
  - los textos en el catálogo.
- **Tests:**
  - los e2e que fijan el tema (`e2e/a11y.ts`, `csp.spec.ts`) cambian de clave;
  - un e2e nuevo para elegir el tema con el ratón y con el teclado, para comprobar que se recuerda al recargar y que «Sistema» sigue al sistema;
  - axe con el desplegable abierto, en los dos temas.
- **Base de datos:** nada.
- **Regula:** no publica un selector de tema en `@jotis-me/react`. Proponer uno queda en la lista de propuestas a Regula, que no bloquea este cambio.
- **Fuera de este cambio:**
  - guardar el tema en la cuenta, para que se repita en otros dispositivos;
  - un selector en las páginas sin sesión;
  - los tipos de actividad nuevos, que van en el cambio siguiente.
