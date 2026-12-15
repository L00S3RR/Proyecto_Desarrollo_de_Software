# Pruebas y depuración del TUPA UNSAAC

La suite reproduce el flujo académico con datos ficticios, Spring Boot, MySQL y la interfaz compilada en Edge. Se puede ejecutar con el sistema de desarrollo abierto porque usa su propia instancia temporal y puertos locales libres.

## Cómo ejecutar

Desde la raíz del proyecto, con Java 21 en `JAVA_HOME`, Node.js 24, MySQL 8.4 y Edge instalados:

```powershell
npm.cmd --prefix frontend ci
pwsh -NoProfile -File .\pruebas\ejecutar.ps1
```

Si MySQL se instaló en otra ruta, pasa el directorio `bin` mediante `-MySqlBin`. El script imprime la carpeta con el resultado TAP, las compilaciones y los registros del backend, Vite y MySQL. Si un caso falla, revisa su respuesta esperada en `resultado.tap` y el registro del servicio correspondiente.

## Cobertura

| Área | Comprobaciones automatizadas |
|---|---|
| Catálogo, RF01 y RF02 | Búsqueda y filtro público, ficha con requisitos, costo y plazo, procedimiento inexistente y página inválida. |
| Registro y seguimiento, RF03 y RF05 | Borrador propio, edición con control de versión, revisión, confirmación, constancia única ante envíos simultáneos, historial y vista «Archivados». |
| Documentos, RF04 | Carga, descarga y retiro en el borrador. Rechazo de formato inválido, prevención de acceso ajeno y validación de adjuntos obligatorios al presentar. |
| Notificaciones, RF06 | Avisos generados por el flujo, filtro de no leídas, lectura persistente y restricción por titular. |
| Centro de ayuda, RF07 | Creación y consulta del ticket propio, respuesta administrativa y rechazo de respuestas duplicadas o de cuentas sin permiso. |
| Atención, RF08 | Recepción, derivación, oficina asignada, observación, subsanación, resolución y cierre. Rechazo de acciones fuera de estado y de expedientes de otra oficina. |
| Reportes, RF09 | Conteo por fecha, estado y oficina, permisos y rechazo de un periodo invertido. |
| Mantenimiento | Alta y cambio de nombre de oficinas, alta y deshabilitación de cuentas, revocación de su sesión, y publicación, edición y retiro de fichas sin modificar un expediente histórico. |
| Interfaz y navegación | Verificación en Edge a 390 px del catálogo, retorno al trámite tras iniciar sesión, guardado de borradores, constancia, historial, notificaciones y ayuda. Acceso al contenido mediante teclado en la portada. |

Esta suite verifica el recorrido integrado de la demo. La carga y validación del catálogo oficial, una revisión completa de accesibilidad y las pruebas del entorno AWS corresponden a verificaciones adicionales.
