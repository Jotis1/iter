# Diseño

## Contexto

`review` guarda el último veredicto del verificador: `verdict` (`approved` o `rejected`) y `reasons`. La validación del contenido exige `approved` en todo lo que está en `reviewed`, y que un rechazo dé sus motivos y se quede en `draft`. `review` no llega a la base de datos: solo se valida. La ingesta lo escribe al generar la unidad.

## Objetivos y lo que queda fuera

**Objetivos:**
- Que un archivo diga quién aprobó lo que está en `reviewed`, sin escribir un veredicto del verificador que no ha existido.
- Que lo ya generado y la ingesta sigan igual.

**Queda fuera:**
- Guardar quién es la persona, cuándo revisó o en qué PR: eso ya lo dice el historial de git.
- Cambiar la base de datos o la app.

## Decisiones

### Un campo `by` dentro de `review`

`review` admite `by: person`. Si no está, el veredicto es del verificador, como hasta ahora. En los archivos solo se escribe cuando es `person`.

Alternativas descartadas:
- **Un veredicto nuevo, `verdict: confirmed`:** mezcla dos cosas en un campo (qué se decidió y quién lo decidió) y obliga a tocar cada sitio que pregunta si algo está aprobado.
- **Quitar `review` en lo corregido a mano:** se pierde la regla que impide pasar algo a `reviewed` sin aprobación. Cualquier error, como olvidar un `status`, se publicaría sin aviso.
- **Volver a pasar lo corregido por el verificador:** gasta la cuota de la suscripción en algo que ya ha revisado la persona responsable. Además, haría falta una opción nueva en la ingesta.

### La persona solo aprueba

`by: person` solo vale con `verdict: approved`. Si la persona no aprueba algo, lo deja en `draft` o lo quita, y los motivos se explican en la PR. Así, un rechazo en un archivo siempre viene del verificador y sigue la regla de siempre: motivos y `draft`.

### Sin motivos

Con `by: person`, `reasons` queda vacío. Los motivos del rechazo anterior del verificador se quitan, porque eran sobre un texto que ya no existe.

## Riesgos y contrapartidas

- [Una ingesta con `--replace` sobre una unidad corregida a mano regenera la unidad y pierde las correcciones] → Es lo que ya pasa hoy con cualquier cambio a mano. `--replace` solo lo lanza la persona responsable, que sabe qué ha corregido. Se anota en el README del contenido.
- [Un agente podría marcar `by: person` en algo que la persona no ha visto] → AGENTS.md limita su uso a una PR de correcciones que ella ha pedido, con lo que ha resuelto o confirmado, y la PR lo enumera. La fusión la hace ella o el agente con su permiso expreso (AGT-007).
