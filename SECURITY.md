# Política de seguridad

## Cómo avisar de una vulnerabilidad

**No abras un issue público ni una PR con el problema.** Avisa en privado desde la pestaña de seguridad del repositorio:

1. Abre <https://github.com/Jotis1/iter/security/advisories/new>.
2. Cuenta qué has encontrado, en qué página o ruta de iter.jotis.me, y cómo reproducirlo.
3. Si puedes, añade una propuesta de arreglo.

Solo lo ve quien mantiene el repositorio. No hace falta que el aviso esté completo: es mejor uno corto ahora que uno perfecto dentro de un mes.

## Qué esperar

- Se acusa recibo del aviso y se confirma si el problema es real.
- Si lo es, se arregla, se despliega y se publica un aviso de seguridad (GHSA) con el crédito de quien lo encontró, si quiere aparecer.
- Hasta que haya arreglo, se pide no publicar los detalles.

## Qué cuenta

- **Entra:** la app desplegada en iter.jotis.me, su inicio de sesión y los datos de las cuentas.
- **No entra:** los avisos de dependencias de desarrollo que no llegan a lo desplegado (los sigue la auditoría del CI), ni los resultados de un escáner automático sin un caso que se pueda reproducir.
