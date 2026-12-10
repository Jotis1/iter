# Spec Delta

## MODIFIED Requirements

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
