# user-accounts Specification

## Purpose

Quién puede entrar en Iter y cómo: la cuenta con Google que hace falta para estudiar, la sesión que la mantiene y la lista de acceso que permite abrir Iter solo a algunas personas.

## Requirements

### Requirement: Entrar con Google
Iter SHALL ofrecer como única forma de entrar el inicio de sesión con Google. Al volver de Google con éxito, la persona SHALL tener sesión y llegar a su inicio. La primera vez SHALL crearse su cuenta con el nombre, el correo y la foto que da Google, sin pedir nada más.

#### Scenario: Primera entrada
- **WHEN** una persona sin cuenta pulsa «Entrar con Google» y acepta en Google
- **THEN** Iter crea su cuenta, le abre sesión y la lleva a su inicio, donde ve su nombre

#### Scenario: Entrada de alguien que ya tenía cuenta
- **WHEN** una persona con cuenta vuelve a entrar con la misma cuenta de Google
- **THEN** Iter no crea otra cuenta: le abre sesión en la que ya tenía

#### Scenario: Cancela en Google
- **WHEN** la persona cancela en la pantalla de Google
- **THEN** vuelve a la página de entrada con un aviso de que no ha entrado, y no se crea nada

### Requirement: Páginas que piden cuenta
Todas las páginas de Iter, salvo la portada, la de entrada y las legales, SHALL pedir sesión. Una petición sin sesión a una de ellas SHALL llevar a la página de entrada y, tras entrar, de vuelta a la página que se pedía, siempre que sea una ruta de Iter.

#### Scenario: Sin sesión a una página interna
- **WHEN** alguien sin sesión abre `/home`
- **THEN** llega a la página de entrada y, al entrar con Google, vuelve a `/home`

#### Scenario: Vuelta a otro dominio
- **WHEN** la página de entrada recibe como destino una URL de otro dominio
- **THEN** tras entrar, Iter lleva al inicio y no a ese dominio

### Requirement: Sesión
La sesión SHALL guardarse en una cookie `HttpOnly`, `Secure` y `SameSite` que ningún script de la página puede leer (SEC-017). SHALL durar 30 días y renovarse con el uso.

#### Scenario: Cookie de sesión
- **WHEN** una persona entra en Iter en producción
- **THEN** la cookie de sesión lleva `HttpOnly`, `Secure` y `SameSite=Lax`, y `document.cookie` no la muestra

#### Scenario: Sesión caducada
- **WHEN** una persona vuelve después de 30 días sin usar Iter
- **THEN** tiene que entrar de nuevo

### Requirement: Cerrar sesión
Una persona con sesión SHALL poder cerrarla desde cualquier página interna. Al cerrarla, la sesión SHALL invalidarse en el servidor, no solo borrarse en el navegador.

#### Scenario: Cerrar sesión
- **WHEN** una persona pulsa «Cerrar sesión»
- **THEN** llega a la portada, y volver atrás a una página interna la lleva a la página de entrada

#### Scenario: Cookie robada tras cerrar
- **WHEN** alguien usa la cookie de una sesión ya cerrada
- **THEN** Iter la trata como si no hubiera sesión

### Requirement: Lista de acceso
La configuración del despliegue SHALL poder fijar una lista de correos con acceso. Si la lista tiene algún correo, solo esas cuentas de Google SHALL poder entrar, y a cualquier otra no se le crea cuenta ni sesión. Si está vacía o no existe, SHALL poder entrar cualquier cuenta de Google.

#### Scenario: Correo fuera de la lista
- **WHEN** la lista tiene correos y entra una cuenta de Google que no está en ella
- **THEN** vuelve a la página de entrada con un aviso de que Iter aún no está abierto, y no se crea cuenta ni sesión

#### Scenario: Correo en la lista
- **WHEN** la lista tiene correos y entra una cuenta de Google que está en ella, escrita con otras mayúsculas
- **THEN** entra con normalidad

#### Scenario: Lista vacía
- **WHEN** la lista está vacía y entra cualquier cuenta de Google
- **THEN** entra con normalidad

#### Scenario: Correo que deja de estar en la lista
- **WHEN** se quita de la lista el correo de una cuenta con sesión abierta y esa persona pide una página interna
- **THEN** la lleva a la página de entrada con el aviso de que Iter aún no está abierto

### Requirement: Límite de intentos de entrada
Iter SHALL limitar los intentos de inicio de sesión por dirección IP (SEC-017). Al pasar el límite, SHALL responder con un error claro y no SHALL iniciar el flujo con Google hasta que pase la ventana.

#### Scenario: Demasiados intentos
- **WHEN** desde una misma IP se inician más intentos de entrada que el límite dentro de la ventana
- **THEN** los siguientes reciben un 429 y la página de entrada dice que se espere un poco
