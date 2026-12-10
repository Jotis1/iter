# app-shell Specification

## Purpose

Lo común a toda página de Iter: la portada pública, la estructura accesible, el idioma, los metadatos para buscadores y los textos de la interfaz en catálogo, con el sistema de diseño Regula.

## Requirements

### Requirement: Portada pública
La portada (`/`) SHALL verse sin sesión y SHALL explicar en pocas líneas qué es Iter, con el botón «Entrar con Google». Una persona con sesión que abre la portada SHALL ir a su inicio.

#### Scenario: Visita sin sesión
- **WHEN** alguien sin sesión abre `iter.jotis.me`
- **THEN** ve qué es Iter y el botón para entrar con Google

#### Scenario: Visita con sesión
- **WHEN** alguien con sesión abre `iter.jotis.me`
- **THEN** llega a `/home`

### Requirement: Inicio con sesión
La página `/home` SHALL saludar a la persona por su nombre y SHALL listar los cursos publicados, cada uno con su avance y un enlace a su página. Mientras no haya contenido publicado, SHALL decir que aún no hay nada que estudiar.

#### Scenario: Inicio vacío
- **WHEN** una persona con sesión abre `/home` y no hay contenido publicado
- **THEN** ve su nombre, un aviso de que todavía no hay cursos y el control para cerrar sesión

#### Scenario: Inicio con cursos
- **WHEN** una persona con sesión abre `/home` y está publicado el curso de Integración Social
- **THEN** ve su nombre y el curso con su avance y su enlace, y no ve el aviso de que no hay cursos

### Requirement: Página de privacidad
Iter SHALL tener una página pública `/privacy` que diga qué datos de la cuenta de Google guarda, qué guarda del estudio de cada cuenta (sus respuestas y cuándo las dio), para qué y cómo pedir que se borren. SHALL enlazarse desde la portada y desde la página de entrada.

#### Scenario: Privacidad sin sesión
- **WHEN** alguien sin sesión abre `/privacy`
- **THEN** ve la página sin que le pida entrar

#### Scenario: Datos del estudio
- **WHEN** alguien lee `/privacy`
- **THEN** la página dice que Iter guarda las respuestas de cada cuenta con su fecha y que se borran con la cuenta

### Requirement: Interfaz construida con Regula
La interfaz SHALL usar los componentes de `@jotis-me/react`, los logos e iconos de `@jotis-me/assets` y los tokens de Regula siempre que exista uno para lo que se necesita. No SHALL crearse un componente, una variable CSS o un color propio que duplique lo que ya da Regula. Ningún color SHALL quedar fuera de los tokens.

#### Scenario: Botón de entrar
- **WHEN** se pinta el botón para entrar con Google
- **THEN** es el `SocialButton` de Regula con el logo de Google de `@jotis-me/assets`, no un botón propio

#### Scenario: Color fuera de los tokens
- **WHEN** una PR añade un color literal (por ejemplo `#4f46e5`) en `apps/web/src`
- **THEN** la comprobación de colores del CI falla y nombra el archivo

### Requirement: Estructura accesible
Cada página SHALL tener enlace para saltar al contenido, una región principal y un solo `h1` (ACC-003, SEO-004). Cada página SHALL pasar axe sin infracciones en los temas claro y oscuro (TST-005, ACC-005), y todo SHALL manejarse con el teclado (ACC-002).

#### Scenario: Salto al contenido
- **WHEN** alguien abre cualquier página y pulsa Tab una vez
- **THEN** el primer foco es el enlace «Ir al contenido», y al activarlo el foco pasa a la región principal

#### Scenario: axe en las páginas
- **WHEN** se pasa axe a la portada, la entrada, la privacidad, el inicio, un curso, una unidad y un apartado, este último antes y después de corregir un test, en los dos temas
- **THEN** no hay infracciones

#### Scenario: Test con el teclado
- **WHEN** alguien responde un test solo con el teclado
- **THEN** puede marcar las opciones, comprobar y volver a responder, y el resultado de la corrección se anuncia a los lectores de pantalla

### Requirement: Idioma
Cada página SHALL declarar `lang="es"` (LOC-001). Los textos que ve la persona SHALL vivir en un catálogo de español, fuera de los componentes que los pintan (LOC-003), y las frases no SHALL montarse a trozos (LOC-004).

#### Scenario: Texto nuevo en la interfaz
- **WHEN** una PR añade un texto visible escrito dentro del JSX
- **THEN** la revisión lo devuelve al catálogo

### Requirement: Metadatos e indexación
Las páginas públicas (portada y privacidad) SHALL tener título, descripción, URL canónica y tarjeta para redes (SEO-001, SEO-002, SEO-007). Las páginas que piden cuenta, la de entrada y las de error SHALL llevar `noindex` y no tener canonical ni tarjeta (SEO-005). Iter SHALL servir `robots.txt` y un sitemap con las páginas públicas (SEO-003).

#### Scenario: Página interna
- **WHEN** se pide el HTML de `/home` o de `/sign-in`
- **THEN** lleva `<meta name="robots" content="noindex">` y no lleva canonical

#### Scenario: Sitemap
- **WHEN** se pide `/sitemap.xml`
- **THEN** lista `/` y `/privacy`, y ninguna página que pida cuenta

### Requirement: Páginas de error
Una ruta que no existe SHALL dar un 404 con una página propia, y un fallo del servidor una página de error propia, las dos con el tono de la suite y un enlace para volver.

#### Scenario: Ruta que no existe
- **WHEN** alguien abre `/no-existe`
- **THEN** recibe un 404 con la página propia y un enlace a la portada

### Requirement: Elegir el tema
Una persona con sesión SHALL poder elegir el tema entre «Sistema», «Claro» y «Oscuro» desde el desplegable de su cuenta, sin salir de la página, y el cambio SHALL verse al momento. El desplegable SHALL marcar la opción elegida. El control SHALL manejarse con el teclado (ACC-002) y anunciar a los lectores de pantalla cuál está elegida.

#### Scenario: Elegir oscuro
- **WHEN** una persona con sesión abre el desplegable de su cuenta y elige «Oscuro» con el sistema en claro
- **THEN** la página pasa a oscuro sin recargar y «Oscuro» queda marcada

#### Scenario: Elegir con el teclado
- **WHEN** una persona abre el desplegable de su cuenta con el teclado, llega a la fila «Tema» y elige «Claro»
- **THEN** la página pasa a claro y los lectores de pantalla anuncian «Claro» como la opción elegida

#### Scenario: Primera visita
- **WHEN** alguien que nunca ha elegido tema abre el desplegable de su cuenta
- **THEN** la opción marcada es «Sistema»

### Requirement: Tema recordado en el navegador
«Claro» y «Oscuro» SHALL recordarse en ese navegador, sin guardarse en la cuenta. «Sistema» SHALL no recordar nada y seguir la preferencia del sistema, también si cambia con la página abierta. El tema SHALL aplicarse antes de la primera pintura, sin destello del otro tema, en todas las páginas, con sesión o sin ella.

#### Scenario: Recargar
- **WHEN** una persona elige «Oscuro» y recarga la página o abre otra
- **THEN** la página se pinta en oscuro desde el primer momento

#### Scenario: Sistema que cambia
- **WHEN** la elección es «Sistema» y el sistema pasa de claro a oscuro con la página abierta
- **THEN** la página pasa a oscuro

#### Scenario: Elección fija y sistema que cambia
- **WHEN** la elección es «Claro» y el sistema pasa a oscuro con la página abierta
- **THEN** la página sigue en claro

#### Scenario: Página sin sesión
- **WHEN** alguien que eligió «Oscuro» cierra sesión y llega a la portada
- **THEN** la portada se pinta en oscuro, y no tiene selector de tema

### Requirement: Desplegable de la cuenta accesible en los dos temas
El desplegable de la cuenta abierto, con la fila «Tema», SHALL pasar axe sin infracciones en los temas claro y oscuro (TST-005, ACC-005).

#### Scenario: axe con el desplegable abierto
- **WHEN** se pasa axe a `/home` con el desplegable de la cuenta abierto, en cada tema
- **THEN** no hay infracciones
