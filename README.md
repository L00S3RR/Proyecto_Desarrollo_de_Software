# TUPA UNSAAC

Plataforma web para la gestión del TUPA de la UNSAAC: catálogo público de procedimientos y flujo interno de atención de expedientes (presentación, mesa de partes, oficina responsable, subsanación, resolución y cierre).

## Stack

| Capa | Tecnología |
|---|---|
| Backend | Java 21, Spring Boot 4.1, Spring Security, Spring JDBC (`JdbcClient`) |
| Base de datos | MySQL 8.4, migraciones con Flyway |
| Frontend | React 19, React Router 7, TypeScript 5.9, Vite 7 |
| Almacenamiento | Adjuntos en disco, metadatos en MySQL |

No se usan entidades JPA: las consultas son SQL explícito en repositorios y los DTO son `record` de Java.

## Estructura

```
backend/
  src/main/java/pe/unsaac/tupa/
    catalogo/          Búsqueda y ficha de procedimientos
    identidad/         Sesión, roles y cuentas demo
    tramites/          Borradores, adjuntos, presentación, mesa, oficina, subsanación, cierre
    notificaciones/    Avisos internos por movimiento
    reportes/          Agregados por estado y oficina
  src/main/resources/
    db/migration/      Esquema versionado (Flyway)
    db/demo/           Datos de demostración (perfil dev)
frontend/
  src/                 Pantallas y cliente de API
```

## Requisitos

- JDK 21 (`java -version` debe reportar 21)
- Node.js 24 con npm
- MySQL 8.4 en ejecución

## Puesta en marcha

### 1. Base de datos

Como administrador de MySQL:

```sql
CREATE DATABASE tupa_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'tupa_app'@'localhost' IDENTIFIED BY 'TU_CLAVE_LOCAL';
GRANT ALL PRIVILEGES ON tupa_dev.* TO 'tupa_app'@'localhost';
FLUSH PRIVILEGES;
```

Flyway crea el esquema al arrancar el backend.

### 2. Backend

Desde `backend/`, abre una terminal de PowerShell 7 y ejecuta lo siguiente.

```powershell
$env:Path = (Join-Path $env:JAVA_HOME 'bin') + ';' + $env:Path
$env:TUPA_DB_PASSWORD = 'TU_CLAVE_LOCAL'
$env:SPRING_PROFILES_ACTIVE = 'dev'
$env:TUPA_DEMO_PASSWORD = Read-Host 'Contraseña demo de solicitantes (mínimo 12 caracteres ASCII)' -MaskInput
$env:TUPA_MESA_DEMO_PASSWORD = Read-Host 'Contraseña demo de mesa de partes (mínimo 12 caracteres ASCII)' -MaskInput
$env:TUPA_OFICINA_DEMO_PASSWORD = Read-Host 'Contraseña demo de oficinas (mínimo 12 caracteres ASCII)' -MaskInput
$env:TUPA_ADMIN_DEMO_PASSWORD = Read-Host 'Contraseña demo de administración (mínimo 12 caracteres ASCII)' -MaskInput
.\mvnw.cmd spring-boot:run
```

API en <http://localhost:8080/api/procedimientos>.

### 3. Frontend

En otra terminal, desde `frontend/`:

```powershell
npm.cmd ci
npm.cmd run dev
```

Aplicación en <http://localhost:5173>. Vite reenvía `/api` al backend; el destino se cambia con `TUPA_API_TARGET`.

## Variables de entorno

| Variable | Valor por defecto | Uso |
|---|---|---|
| `TUPA_DB_URL` | `jdbc:mysql://127.0.0.1:3306/tupa_dev` | Conexión JDBC |
| `TUPA_DB_USER` | `tupa_app` | Usuario de base de datos |
| `TUPA_DB_PASSWORD` | vacío | Contraseña de base de datos |
| `TUPA_HOST` / `TUPA_PORT` | `127.0.0.1` / `8080` | Dirección del backend |
| `TUPA_COOKIE_SECURE` | `false` | Cookies solo por HTTPS (activar en producción) |
| `TUPA_ADJUNTOS_DIR` | `.local/adjuntos` | Directorio de archivos adjuntos |
| `SPRING_PROFILES_ACTIVE` | — | `dev` carga datos y cuentas de demostración |
| `TUPA_DEMO_PASSWORD` | — | Clave de los dos solicitantes demo |
| `TUPA_MESA_DEMO_PASSWORD` | — | Clave de mesa de partes demo |
| `TUPA_OFICINA_DEMO_PASSWORD` | — | Clave de las oficinas demo |
| `TUPA_ADMIN_DEMO_PASSWORD` | — | Clave del administrador demo |
| `TUPA_API_TARGET` | `http://127.0.0.1:8080` | Proxy de Vite hacia el backend |

Las contraseñas demo deben tener entre 12 y 72 bytes.

## Cuentas de demostración

Solo existen con el perfil `dev` y la variable de contraseña correspondiente definida al arrancar.

| Correo | Rol |
|---|---|
| `solicitante1@example.test` | Solicitante |
| `solicitante2@example.test` | Solicitante |
| `mesa@example.test` | Mesa de partes |
| `oficina-academica@example.test` | Oficina (procedimientos académicos) |
| `oficina-administrativa@example.test` | Oficina (procedimientos administrativos) |
| `admin@example.test` | Administrador (reportes) |

## Reportes de trámites

Entra con `admin@example.test` o con una cuenta de oficina y abre «Reportes». Administración puede consultar todas las oficinas y los expedientes pendientes de asignación. El personal de oficina ve los expedientes asignados a su propia unidad.

El periodo inicial va desde el primer día del mes hasta hoy. El reporte incluye ambas fechas según el horario de Lima y toma como referencia la fecha de presentación. Los totales se agrupan por estado y oficina actuales. «Activos» incluye los expedientes aún sin cerrar, aunque estén resueltos. Los borradores quedan fuera del conteo.

## Administración y ayuda

Entra como `admin@example.test` y abre «Administración».

- En «Mantener catálogo TUPA» puedes crear categorías y procedimientos, editar el costo, el plazo y los requisitos, y retirar o volver a publicar una ficha. Cada edición guarda una nueva versión. Los expedientes ya presentados conservan la ficha y los requisitos originales.
- En «Gestionar cuentas y roles» puedes registrar cuentas, cambiar el rol, asignar una oficina, habilitar o deshabilitar el acceso y renovar la contraseña. Los cambios de acceso cierran la sesión anterior de la cuenta afectada. En «Gestionar oficinas» puedes crear o renombrar unidades.
- En «Responder tickets de ayuda», administración consulta los tickets y guarda una respuesta por consulta. El solicitante abre «Centro de ayuda» desde «Mis trámites» para enviar una consulta y ver sus propios tickets y respuestas.

## API

Todas las escrituras requieren el token CSRF obtenido en `GET /api/csrf`, enviado en la cabecera que indique la respuesta.

| Método | Ruta | Rol |
|---|---|---|
| GET | `/api/procedimientos?q=&categoria=&pagina=` | público |
| GET | `/api/procedimientos/categorias` | público |
| GET | `/api/procedimientos/{codigo}` | público |
| GET | `/api/csrf` | público |
| GET | `/api/sesion` | autenticado |
| POST | `/api/sesion` | formulario `username` / `password` |
| POST | `/api/sesion/cerrar` | autenticado |
| GET/POST | `/api/borradores` | solicitante |
| GET/PUT | `/api/borradores/{id}` | solicitante |
| GET | `/api/borradores/{id}/revision` | solicitante |
| GET/POST/DELETE | `/api/borradores/{id}/documentos[/{requisito}]` | solicitante |
| POST | `/api/tramites/{id}/presentacion` | solicitante |
| GET | `/api/tramites` | solicitante |
| GET | `/api/tramites/{id}/constancia` | solicitante |
| GET | `/api/tramites/{id}/movimientos` | solicitante |
| GET/POST | `/api/tramites/{id}/subsanaciones[/pendiente]` | solicitante |
| GET | `/api/mesa/tramites` | mesa de partes |
| GET | `/api/mesa/oficinas` | mesa de partes |
| POST | `/api/mesa/tramites/{id}/recepcion` | mesa de partes |
| POST | `/api/mesa/tramites/{id}/derivaciones` | mesa de partes |
| GET | `/api/oficina/tramites` | oficina |
| GET | `/api/oficina/tramites/{id}` | oficina |
| POST | `/api/oficina/tramites/{id}/observaciones` | oficina |
| POST | `/api/oficina/tramites/{id}/resolucion` | oficina |
| POST | `/api/oficina/tramites/{id}/cierre` | oficina |
| GET | `/api/notificaciones?soloNoLeidas=&pagina=` | solicitante |
| GET | `/api/notificaciones/resumen` | solicitante |
| PUT | `/api/notificaciones/{id}/lectura` | solicitante |
| GET | `/api/reportes/tramites?desde=&hasta=&estado=&oficinaId=` | administrador / oficina |
| GET/POST | `/api/admin/catalogo/procedimientos` y `/api/admin/catalogo/categorias` | administrador |
| GET | `/api/admin/catalogo/procedimientos/{id}` | administrador |
| PUT | `/api/admin/catalogo/procedimientos/{id}/version` o `/visibilidad` | administrador |
| GET/POST/PUT | `/api/admin/oficinas` y `/api/admin/cuentas` | administrador |
| GET/POST | `/api/ayuda/tickets` | solicitante |
| GET | `/api/admin/tickets` | administrador |
| PUT | `/api/admin/tickets/{id}/respuesta` | administrador |

## Pruebas integradas

Desde la raíz del proyecto, en PowerShell 7:

```powershell
npm.cmd --prefix frontend ci
pwsh -NoProfile -File .\pruebas\ejecutar.ps1
```

La suite compila el backend y el frontend, levanta MySQL en una carpeta temporal y usa puertos locales libres. Usa cuentas y expedientes ficticios. Los registros de cada ejecución quedan en `.local/pruebas/`, incluido `resultado.tap`. Consulta la [matriz de cobertura](pruebas/README.md) para conocer los casos y su alcance.

## Despliegue en AWS

La [guía de EC2](despliegue/README.md) describe cómo instalar la demo y comprobarla por SSH.

## Compilación

```powershell
cd backend; .\mvnw.cmd clean package
cd frontend; npm.cmd run build
```

Artefactos en `backend/target/` y `frontend/dist/`.

## Notas

- Los adjuntos admiten PDF y JPEG, máximo 10 MiB por archivo y 50 MiB por expediente; el tipo se valida por firma del contenido, no solo por extensión.
- El perfil `dev` solo debe usarse con una base de datos de desarrollo.
- En producción se requiere HTTPS, `TUPA_COOKIE_SECURE=true` y un mecanismo real de identidad institucional.
- La base de datos y el directorio de adjuntos deben respaldarse juntos.
