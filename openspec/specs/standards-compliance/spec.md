# standards-compliance Specification

## Purpose

Cómo cumple Iter las normas de la suite definidas en Regula: las comprobaciones del CI que fallan cuando el código, un commit o la configuración se salen de ellas, y el job puerta que protege la rama principal.

## Requirements

### Requirement: Todo entra por PR con la puerta en verde
La rama `main` SHALL aceptar cambios solo por PR, y el único check obligatorio SHALL ser el job puerta «CI» (GIT-004, INT-003). La puerta SHALL fallar si falla, se cancela o no corre un job de código que tenía que correr. Un agente SHALL fusionar una PR solo con permiso expreso de la persona responsable para esa PR (AGT-007).

#### Scenario: Un job de código falla
- **WHEN** en una PR falla el job de comprobaciones
- **THEN** la puerta «CI» falla y nombra ese job

#### Scenario: Un job se salta porque falló otro
- **WHEN** un job de código se salta porque falló otro del que depende
- **THEN** la puerta «CI» falla, aunque GitHub dé por bueno el salto

### Requirement: Detección de cambios con rutas seguras
Un job de detección SHALL comparar lo cambiado con una lista explícita de rutas seguras (INT-002). Los jobs de código SHALL saltarse solo si todos los archivos cambiados están en la lista. El CI, la configuración de Turbo y de Biome, el lockfile y los scripts nunca SHALL estar en ella.

#### Scenario: Solo cambia OpenSpec
- **WHEN** una PR solo toca archivos de `openspec/`
- **THEN** los jobs de código se saltan y la puerta «CI» pasa

#### Scenario: Cambia OpenSpec y un archivo de código
- **WHEN** una PR toca `openspec/` y un archivo de `apps/web/src/`
- **THEN** corren todos los jobs de código

### Requirement: Comprobaciones sin navegador
En cada PR y en cada push a `main`, el CI SHALL pasar, sin avisos, Biome, los tipos, los tests unitarios y el build con Turbo (STK-003 a STK-005), además de las comprobaciones de normas de desarrollo, de CI y de auditoría de dependencias (SEC-001). Cualquiera que falle SHALL hacer fallar el job.

#### Scenario: Aviso de Biome
- **WHEN** una PR trae código con un aviso de Biome
- **THEN** el job de comprobaciones falla

#### Scenario: Dependencia con aviso crítico
- **WHEN** una dependencia tiene un aviso de seguridad alto o crítico sin excepción vigente
- **THEN** la auditoría falla y nombra el paquete

### Requirement: Normas de desarrollo comprobadas
Una comprobación del repo SHALL fallar, nombrando la norma y el archivo, cuando se incumplan las normas verificables de estructura, nombres, código, configuración, agentes y dependencias: entre ellas STR-001 a STR-006, NAM-001, COD-001, COD-002, VER-006, VER-010, AGT-001 a AGT-003 y STK-004.

#### Scenario: Test dentro de src
- **WHEN** una PR añade `apps/web/src/lib/session.test.ts`
- **THEN** la comprobación falla, cita STR-002 y nombra el archivo

#### Scenario: Paquete mal nombrado
- **WHEN** un `package.json` del workspace se llama `web`
- **THEN** la comprobación falla, cita NAM-001 y propone `me.jotis.iter.web`

### Requirement: Workflows seguros comprobados
Una comprobación del repo SHALL fallar si un workflow usa una acción de terceros (fuera de `actions/` y `github/`) sin fijar por SHA (SEC-007), no declara `permissions` mínimos (SEC-006), mete valores del evento dentro de un `run:` (SEC-008), filtra por rutas o ramas un workflow con checks obligatorios (INT-001) o no cancela la ejecución anterior en la misma rama (INT-008).

#### Scenario: Acción por etiqueta
- **WHEN** una PR añade `uses: oven-sh/setup-bun@v2`
- **THEN** la comprobación de normas de desarrollo falla, cita SEC-007 y nombra la acción

### Requirement: Commits comprobados
En cada PR, el CI SHALL comprobar que todos sus commits siguen Conventional Commits (GIT-001) y no llevan punto medio ni rayas (LNG-005), nombrando el commit que falla. Los commits de fusión que genera GitHub SHALL quedar fuera.

#### Scenario: Commit sin tipo
- **WHEN** una PR trae el commit `Arreglos varios`
- **THEN** el job de commits falla y nombra ese commit

### Requirement: Pruebas con navegador sobre una base de datos real
El CI SHALL pasar los e2e de Playwright contra la app construida y un PostgreSQL con las migraciones aplicadas, con axe en cada página (TST-005). Los e2e SHALL abrir sesión sin pasar por Google y sin que la app tenga ninguna ruta o atajo para ello: la sesión se crea en la base de datos de pruebas.

#### Scenario: Página interna en el e2e
- **WHEN** el e2e abre `/home` con una sesión de prueba creada en su base de datos
- **THEN** ve el inicio y axe no encuentra infracciones

#### Scenario: La app no tiene puerta trasera
- **WHEN** se busca en `apps/web/src` una ruta o variable que abra sesión sin Google
- **THEN** no la hay

### Requirement: Rendimiento de las páginas públicas
El CI SHALL comprobar el peso de cada página pública frente a su presupuesto (PRF-002) y SHALL fallar por el CLS medido con Lighthouse, no por su puntuación (PRF-003).

#### Scenario: Portada por encima del presupuesto
- **WHEN** una PR hace que el JS de la portada pase de su presupuesto
- **THEN** la comprobación de peso falla y dice cuánto se pasa

### Requirement: Dependencias revisadas cada semana
El repo SHALL tener Dependabot revisando cada semana las dependencias de Bun y las acciones de GitHub, con las actualizaciones de seguridad activadas (STK-007, SEC-003).

#### Scenario: Configuración de Dependabot
- **WHEN** la comprobación de desarrollo lee `.github/dependabot.yml`
- **THEN** encuentra los ecosistemas de Bun y de GitHub Actions con intervalo semanal
