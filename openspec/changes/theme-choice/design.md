# Design

## Context

- **Lo que hay:** `apps/web/public/theme-init.js`, copiado de Scaena, se carga bloqueante en `<head>` con el nonce de la CSP. Lee `localStorage.theme` (`light` o `dark`) y, si no hay nada, el sistema. También sigue los cambios del sistema mientras no haya elección guardada. `<html>` ya lleva `suppressHydrationWarning`, porque la clase `dark-mode` la pone el script y no el servidor.
- **La referencia es la web de Regula:**
  - `lib/theme.ts` lleva los tres estados, la clave `regula-tema` con `claro` u `oscuro`, el evento `regula:theme` y `followSystem()`;
  - `ThemeScript.astro` aplica el tema y deja `data-tema` en `<html>`;
  - en el menú móvil, la elección es una fila «Tema» con un `ButtonGroup`.
- **`@jotis-me/react` 0.11.1 no exporta ningún selector de tema.** El `Dropdown` acepta `footer`, que se pinta dentro del panel tras una raya. Con `selectedValue`, todo el menú pasa a ser de elección única, así que no sirve para mezclar el tema con «Cerrar sesión».
- **Los e2e** fijan el tema con `localStorage.setItem("theme", …)` en `e2e/a11y.ts` y `e2e/csp.spec.ts`.

## Goals / Non-Goals

**Goals:**
- Hacer lo mismo que Regula, con nombres y comportamiento iguales, para que proponerlo luego como componente compartido sea mover código y no rehacerlo.
- Ni un destello del tema equivocado, en ninguna página.

**Non-Goals:**
- Un componente propio que duplique lo que Regula pueda publicar: lo que se escribe aquí es un hook pequeño y una fila hecha con componentes de Regula.
- Sincronizar el tema entre pestañas abiertas. Cada pestaña lo lee al cargar.

## Decisions

### 1. Script de antes de pintar al estilo de Regula

`theme-init.js` lee `localStorage["iter-tema"]`. Si vale `claro` u `oscuro`, esa es la elección; si no, la elección es `sistema`. Con ella:

- pone `dark-mode` según la elección, o según `prefers-color-scheme` si es `sistema`;
- deja `data-tema` en `<html>`.

Además, mientras la elección sea `sistema`, sigue los cambios de la preferencia del sistema. Esto ya lo hacía el script actual.

- **Por qué cambiar la clave:** así coincide con Regula (`<app>-tema`, valores en español). Nadie tiene nada guardado con la clave antigua, porque no había control. No hace falta migrar.
- **Por qué seguir con un archivo en `public/` y no inline:** con la CSP de nonce y `strict-dynamic`, el archivo con nonce ya funciona y ya tiene su e2e (`csp.spec.ts`). Pasarlo a inline no aporta nada.

### 2. `src/features/theme/theme.ts`, sacado de `lib/theme.ts` de Regula

Exporta `ThemeChoice`, `themeChoice()`, `setTheme(choice)` y `onThemeChange(fn)`. Son las mismas funciones de Regula, con la clave `iter-tema` y el evento `iter:theme`. Los nombres de las opciones no van aquí, sino en el catálogo de textos (LOC-003).

- **`setTheme`** guarda la elección, o la borra si es `sistema`. Después actualiza `data-tema`, aplica `dark-mode` y avisa con el evento.
- **Seguir al sistema con la página abierta** ya lo hace `theme-init.js`, que corre en todas las páginas. Por eso aquí no hace falta `followSystem()`: un solo sitio escucha `prefers-color-scheme`.

Un hook `useTheme()` da `[choice, setTheme]` y se suscribe al evento. Hasta hidratar devuelve `sistema`; no se nota, porque el desplegable solo se abre ya hidratado.

### 3. Fila «Tema» en el pie del desplegable de la cuenta

`AccountMenu` pasa a `Dropdown` un `footer` con el texto «Tema» y un `ButtonGroup` de tamaño `sm`, con tres opciones de solo icono:

- «Sistema», con `Monitor01`;
- «Claro», con `Sun`;
- «Oscuro», con `Moon01`.

El nombre de cada opción es su nombre accesible, y el `ButtonGroup` marca la elegida con `aria-pressed`. Elegir no cierra el menú, así que el cambio se ve con el panel abierto.

- **Por qué solo icono:** el panel mide 240 px como mínimo. «Tema» y tres botones con texto no caben sin ensancharlo. Los iconos son los mismos que usa Regula para estas opciones.
- **Por qué en el pie y no como ítems del menú:** los ítems son acciones, y `selectedValue` convertiría todo el menú en una elección única. Tres acciones sueltas no podrían enseñar cuál está elegida.
- **Alternativa de reserva:** un `ThemeMenu` suelto en la cabecera, junto a la cuenta, como el de la cabecera de Regula: un `Dropdown` con `selectedValue`. Se usa solo si la fila del pie no se puede manejar con el teclado (ver Riesgos). La preferencia del responsable es el desplegable de la cuenta.

### 4. Textos

En el catálogo `es.ts` van «Tema», «Sistema», «Claro» y «Oscuro» (LOC-003).

### 5. Tests

- **e2e nuevo, `theme.spec.ts`:**
  - elegir «Oscuro» con el ratón;
  - elegir «Claro» con el teclado;
  - que la elección se recuerda al recargar;
  - que con «Sistema» se sigue `page.emulateMedia({ colorScheme })`, y con «Claro» no;
  - que la portada aplica lo guardado sin selector;
  - axe con el desplegable abierto, en los dos temas.
- **Ayudas que cambian:** `openIn` y el e2e de la CSP escriben la clave nueva.
- **Sin tests unitarios del módulo:** depende de `localStorage`, `matchMedia` y el DOM, y los unitarios de la app no tienen DOM. Lo cubren los e2e.

## Risks / Trade-offs

- **[Riesgo] El teclado en el pie del menú.** El pie está dentro del popover del menú de React Aria. Con el teclado, las flechas recorren los ítems y Tab puede cerrar el menú en lugar de llegar a los botones del pie. → La primera tarea lo comprueba con un e2e antes de nada más. Si no se llega con el teclado, se usa la reserva de la decisión 3 y se avisa al responsable antes de seguir. No se añade manejo de teclado propio encima del componente de Regula.
- **[Compromiso] Solo icono.** Se entiende menos que con texto. → Cada botón tiene su nombre accesible, y la fila lleva la etiqueta «Tema».
- **[Compromiso] El tema no viaja con la cuenta.** Elegirlo en el móvil no cambia el ordenador. → Queda fuera a propósito: el tema es del dispositivo. Si hiciera falta, sería otro cambio.

## Migration Plan

No hay datos que migrar. Al desplegar, la clave `theme` deja de leerse y, como nadie la tenía, nadie nota el cambio. Para volver atrás basta con revertir la PR.
