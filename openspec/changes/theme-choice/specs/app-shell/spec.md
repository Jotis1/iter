# Spec Delta

## ADDED Requirements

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
