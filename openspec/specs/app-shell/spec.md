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
