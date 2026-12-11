# Contenido de los cursos

Aquí está el contenido que Iter enseña, generado por el pipeline de ingesta (`bun run ingest`) y revisado en su PR. Lo carga en la base de datos el último paso de `vercel-build` (`scripts/sync-content.ts`): fusionar en `main` es publicar.

## Carpetas

```text
<curso>/course.yaml
<curso>/<módulo>/module.yaml
<curso>/<módulo>/<NN-unidad>/unit.yaml
<curso>/<módulo>/<NN-unidad>/sections/<apartado>.md
<curso>/<módulo>/<NN-unidad>/concepts/<concepto>.yaml
```

- **Apartados:** un archivo Markdown por apartado o subapartado, con su frontmatter y el texto de la lección. El texto no admite HTML.
- **Conceptos:** un archivo YAML por concepto, con su definición y sus actividades. Una actividad siempre cuelga de un concepto.
- **Actividades:** de los tipos registrados en `packages/content`: `test`, `true-false`, `matching`, `ordering` y `gaps`. La ingesta genera tres por concepto, de tipos distintos.
- **Textos sin repetir:** en `matching`, `ordering` y `gaps` las respuestas nombran las piezas por su texto, así que la validación no deja repetir un texto dentro de una actividad.
- **Identificadores:** estables y legibles: `cis-01` para la unidad, `cis-01/2.1.1` para un apartado, `cis-01/socializacion` para un concepto y `cis-01/socializacion/test-1` para una actividad.
- **Origen:** cada apartado, concepto y actividad apunta al PDF del que sale con `source`: el nombre del archivo, la página y el SHA-256 de la cita normalizada. El texto del material nunca se guarda aquí.

## Estados

- `draft`: no se publica. Es lo que el verificador ha rechazado dos veces, o lo que alguien quiere dejar fuera.
- `reviewed`: aprobado por el verificador, o corregido a mano y revisado por la persona responsable. Se publica al fusionar, si su apartado y su concepto también lo están.

Lo corregido a mano en una PR de correcciones que pide la persona responsable lleva `review` con `verdict: approved` y `by: person`, sin motivos: el veredicto anterior del verificador era sobre otro texto. La persona solo aprueba; lo que no aprueba se deja en `draft` o se quita.

Una ingesta con `--replace` regenera la unidad entera y pierde lo corregido a mano.

Para retirar algo publicado basta con quitarlo o pasarlo a `draft`: la carga lo marca como retirado y deja de verse, sin borrarlo.

## Comprobaciones

- `bun run test` valida toda la carpeta, igual que la CI: esquemas, identificadores únicos, padres que existen, tipos de actividad registrados y Markdown sin HTML.
- Los esquemas y los tipos de actividad están en `packages/content`.
