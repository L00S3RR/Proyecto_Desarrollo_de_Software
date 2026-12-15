# TUPA UNSAAC — Plataforma Web para la Optimización de la Gestión del TUPA

Plataforma web para la gestión del **Texto Único de Procedimientos Administrativos (TUPA)** de la UNSAAC: catálogo público de procedimientos y flujo interno de atención de expedientes (presentación, mesa de partes, oficina responsable, subsanación, resolución y cierre).

---

## 1. Stack tecnológico

| Capa | Tecnología |
|---|---|
| Backend | Java 21, Spring Boot 4.1.1, Spring Security, Spring Data JPA + `JdbcClient` |
| Base de datos | MySQL 8.4, migraciones con Flyway |
| Frontend | React 19, React Router 7, TypeScript 5.9, Vite 7 |
| Almacenamiento | Adjuntos en disco, metadatos en MySQL |
| Documentación API | Springdoc OpenAPI (Swagger UI) |
| Monitoreo | Spring Boot Actuator (`/actuator/health`, `/actuator/info`) |
| Pruebas | JUnit 5 + Mockito (`spring-boot-starter-test`) |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |
| Contenedores | Docker multi-stage (backend/frontend) + `docker-compose.yml` |

---

## 2. Estructura del proyecto

```text
backend/
  src/main/java/pe/unsaac/tupa/
    catalogo/          Catálogo público y mantenimiento de procedimientos/categorías/oficinas/requisitos
    identidad/         Sesión, roles, cuentas demo y bootstrap de administrador
    tramites/          Borradores, adjuntos, presentación, mesa, oficina, subsanación, cierre
    notificaciones/    Avisos internos por movimiento
    reportes/          Agregados por estado y oficina
  src/main/resources/
    db/migration/      Esquema versionado (Flyway)
    db/demo/           Datos de demostración (perfil dev)
    application*.properties
  src/test/java/       Pruebas unitarias
  Dockerfile
frontend/
  src/
    admin.tsx          Panel de administración (mantenimiento)
    reportes.tsx       Reportes por estado/oficina
    catalogo.tsx       Catálogo público y ficha
    borradores.tsx     Borradores de solicitud
    documentos.tsx     Carga y validación de adjuntos
    presentacion.tsx   Revisión y presentación
    seguimiento.tsx    Historial y estados
    subsanacion.tsx    Subsanación de observaciones
    mesa.tsx           Bandeja y detalle de mesa de partes
    oficina.tsx        Bandeja y detalle de oficina
    notificaciones.tsx Notificaciones
    sesion.tsx         Login, roles y protección de rutas
    api.ts             Cliente HTTP con CSRF
  Dockerfile
  nginx.conf
docker-compose.yml
.env.example
.github/workflows/ci.yml
README.md
```

---

## 3. Requisitos previos (desarrollo local)

- **JDK 21** (`java -version` debe reportar 21)
- **Node.js 24** con npm
- **MySQL 8.4** en ejecución
- **Docker** y **Docker Compose** (opcional, para despliegue o pruebas en contenedores)

### Instalación rápida de JDK 21 en Ubuntu/Debian
```bash
sudo apt update
sudo apt install -y openjdk-21-jdk
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export PATH="$JAVA_HOME/bin:$PATH"
```

### Node 24 (opcional con nvm)
```bash
nvm install 24
nvm use 24
```

---

## 4. Puesta en marcha local

### 4.1 Base de datos
Como administrador de MySQL:
```sql
CREATE DATABASE tupa_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'tupa_app'@'localhost' IDENTIFIED BY 'TU_CLAVE_LOCAL';
CREATE USER 'tupa_app'@'127.0.0.1' IDENTIFIED BY 'TU_CLAVE_LOCAL';
GRANT ALL PRIVILEGES ON tupa_dev.* TO 'tupa_app'@'localhost';
GRANT ALL PRIVILEGES ON tupa_dev.* TO 'tupa_app'@'127.0.0.1';
FLUSH PRIVILEGES;
```
Flyway crea el esquema al arrancar el backend.

### 4.2 Backend
En Linux/macOS:
```bash
cd backend
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export PATH="$JAVA_HOME/bin:$PATH"
export TUPA_DB_PASSWORD='TU_CLAVE_LOCAL'
export SPRING_PROFILES_ACTIVE=dev
export TUPA_DEMO_PASSWORD='Solicitante2026!'
export TUPA_MESA_DEMO_PASSWORD='MesaPartes2026!'
export TUPA_OFICINA_DEMO_PASSWORD='Oficina2026!'
export TUPA_ADMIN_DEMO_PASSWORD='Admin2026Seguro!'
./mvnw spring-boot:run
```
API en `http://localhost:8080/api/procedimientos`.

> **Nota:** las contraseñas demo deben tener entre **12 y 72 bytes**. `Admin2026Seguro!` cumple; `Admin2026!` (10 bytes) no.

### 4.3 Frontend
En otra terminal:
```bash
cd frontend
npm ci
npm run dev
```
Aplicación en `http://localhost:5173`. Vite reenvía `/api` al backend (`TUPA_API_TARGET`, por defecto `http://127.0.0.1:8080`).

---

## 5. Cuentas de demostración (perfil `dev`)

Solo existen con el perfil `dev` y las variables de contraseña definidas al arrancar.

| Correo | Contraseña | Rol |
|---|---|---|
| `solicitante1@example.test` | `Solicitante2026!` | Solicitante |
| `solicitante2@example.test` | `Solicitante2026!` | Solicitante |
| `mesa@example.test` | `MesaPartes2026!` | Mesa de partes |
| `oficina-academica@example.test` | `Oficina2026!` | Oficina (académicos) |
| `oficina-administrativa@example.test` | `Oficina2026!` | Oficina (administrativos) |
| `admin@example.test` | `Admin2026Seguro!` | Administrador |

---

## 6. Docker y despliegue

```bash
cp .env.example .env
# edita contraseñas fuertes en .env
docker compose up --build
```

Servicios:
- `mysql` (MySQL 8.4)
- `backend` (Spring Boot, healthcheck con `curl` a `/actuator/health`)
- `frontend` (nginx en `5173`, proxy `/api` al backend)

Para producción:
- `SPRING_PROFILES_ACTIVE=prod`
- `TUPA_COOKIE_SECURE=true`
- HTTPS obligatorio (reverse proxy/dominio)
- `TUPA_BOOTSTRAP_ADMIN_EMAIL` y `TUPA_BOOTSTRAP_ADMIN_PASSWORD` crean el administrador inicial en BD vacía (perfil no-dev).

---

## 7. Variables de entorno principales

| Variable | Default | Uso |
|---|---|---|
| `TUPA_DB_URL` | `jdbc:mysql://127.0.0.1:3306/tupa_dev` | Conexión JDBC |
| `TUPA_DB_USER` | `tupa_app` | Usuario de BD |
| `TUPA_DB_PASSWORD` | vacío | Contraseña de BD |
| `TUPA_HOST` / `TUPA_PORT` | `127.0.0.1` / `8080` | Backend |
| `TUPA_COOKIE_SECURE` | `false` | Cookies solo HTTPS |
| `TUPA_ADJUNTOS_DIR` | `.local/adjuntos` | Directorio de adjuntos |
| `SPRING_PROFILES_ACTIVE` | — | `dev` carga datos demo |
| `TUPA_DEMO_PASSWORD` | — | Solicitantes demo |
| `TUPA_MESA_DEMO_PASSWORD` | — | Mesa demo |
| `TUPA_OFICINA_DEMO_PASSWORD` | — | Oficinas demo |
| `TUPA_ADMIN_DEMO_PASSWORD` | — | Admin demo |
| `TUPA_BOOTSTRAP_ADMIN_EMAIL` | — | Admin inicial en prod |
| `TUPA_BOOTSTRAP_ADMIN_PASSWORD` | — | Clave admin inicial (12–72 bytes) |
| `TUPA_API_TARGET` | `http://127.0.0.1:8080` | Proxy de Vite |

---

## 8. Documentación de la API y monitoreo

- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **OpenAPI JSON:** `http://localhost:8080/v3/api-docs`
- **Health:** `http://localhost:8080/actuator/health`
- **Info:** `http://localhost:8080/actuator/info`

Todas las escrituras requieren token CSRF obtenido en `GET /api/csrf`, enviado en la cabecera indicada por la respuesta. En Swagger UI el CSRF está habilitado (`springdoc.swagger-ui.csrf.enabled=true`).

### Endpoints principales
| Método | Ruta | Rol |
|---|---|---|
| GET | `/api/procedimientos?q=&categoria=&pagina=` | público |
| GET | `/api/procedimientos/categorias` | público |
| GET | `/api/procedimientos/{codigo}` | público |
| GET | `/api/csrf` | público |
| GET/POST | `/api/sesion` | autenticación |
| POST | `/api/sesion/cerrar` | autenticado |
| GET/POST/PUT | `/api/borradores[/{id}]` | solicitante |
| GET/POST/DELETE | `/api/borradores/{id}/documentos[/{requisito}]` | solicitante |
| POST | `/api/tramites/{id}/presentacion` | solicitante |
| GET | `/api/tramites`, `/api/tramites/{id}/constancia`, `/api/tramites/{id}/movimientos` | solicitante |
| GET/POST | `/api/tramites/{id}/subsanaciones[/pendiente]` | solicitante |
| GET/POST | `/api/mesa/tramites[/{id}/recepcion\|derivaciones]` | mesa de partes |
| GET/POST | `/api/oficina/tramites[/{id}/observaciones\|resolucion\|cierre]` | oficina |
| GET/PUT | `/api/notificaciones`, `/api/notificaciones/{id}/lectura` | autenticado |
| GET | `/api/reportes/tramites?desde=&hasta=&estado=&oficinaId=` | admin / oficina |
| GET/POST | `/api/admin/procedimientos`, `/{id}/version`, `/categorias`, `/oficinas` | admin |
| GET/POST/PUT/DELETE | `/api/admin/categorias`, `/oficinas`, `/requisitos`, `/usuarios` | admin |

---

## 9. Cumplimiento de requerimientos del proyecto

| Requerimiento / Objetivo | Dónde se cumple en el código |
|---|---|
| **1. Mejorar interfaz y UX** | `frontend/src/styles.css`, `main.tsx`, componentes con accesibilidad (`aria-*`, skip link, focus visible), estados de carga/error |
| **2. Consulta de procedimientos, requisitos y costos** | `backend/src/main/java/pe/unsaac/tupa/catalogo/CatalogoController.java`, `CatalogoRepository.java`, `ProcedimientoVigente.java`, `frontend/src/catalogo.tsx` |
| **3. Registro y seguimiento de trámites** | `tramites/BorradorController.java`, `PresentacionController.java`, `HistorialRepository.java`, `seguimiento.tsx`, `presentacion.tsx` |
| **4. Notificaciones sobre estado** | `notificaciones/NotificacionController.java`, `NotificacionRepository.java`, `frontend/src/notificaciones.tsx` |
| **5. Gestión y validación de documentos digitales** | `tramites/AdjuntoService.java` (validación por firma PDF/JPEG, límites 10 MiB/50 MiB), `AdjuntoController.java`, `documentos.tsx`, `subsanacion.tsx` |
| **6. Panel de control para oficinas** | `tramites/MesaController.java`, `OficinaController.java`, `frontend/src/mesa.tsx`, `oficina.tsx` |
| **7. Reportes y estadísticas** | `reportes/ReporteController.java`, `ReporteService.java`, `ReporteRepository.java`, `frontend/src/reportes.tsx` |
| **8. Accesibilidad y disponibilidad** | `frontend/src/styles.css` (focus, contraste, skip link, responsive), `Actuator` health, Docker healthcheck, CI |
| **Módulos de mantenimiento** | `catalogo/AdminCatalogoController.java`, `catalogo/AdminMantenimientoController.java`, `frontend/src/admin.tsx` |
| **Diseño de BD versionado** | `backend/src/main/resources/db/migration/V1..V10__*.sql`, `db/demo/V1.1__catalogo_demo.sql` |
| **Control de versiones Git** | Historial de commits en la rama `feat/bloque2-docker-swagger-prod`, `.gitignore`, rama de trabajo y fork/PR |
| **Pruebas** | `backend/src/test/java/pe/unsaac/tupa/tramites/AdjuntoServiceTest.java`, `PresentacionServiceTest.java`, `notificaciones/NotificacionRepositoryTest.java` |
| **Despliegue en nube** | `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`, `.env.example`, `application-prod.properties` |
| **Bootstrap de admin en prod** | `identidad/BootstrapAdmin.java` |
| **Datos demo para reportes** | `identidad/SeedTramitesDemo.java` (solo perfil `dev`) |

---

## 10. Pruebas y CI

```bash
cd backend
./mvnw test
```
Resultado esperado: **8 tests, 0 fallos** (validación PDF/JPG, límites 413, flujo de presentación, repositorio de notificaciones).

CI: `.github/workflows/ci.yml` ejecuta en cada push/PR:
- Backend: JDK 21 + `./mvnw -B test`
- Frontend: Node 24 + `npm ci` + `npm run build`

---

## 11. Compilación

```bash
cd backend && ./mvnw clean package
cd frontend && npm run build
```
Artefactos en `backend/target/` y `frontend/dist/`.

---

## 12. Notas de seguridad y producción

- Los adjuntos admiten **PDF y JPEG**, máximo **10 MiB por archivo** y **50 MiB por expediente**; el tipo se valida por **firma del contenido**, no solo por extensión.
- El perfil `dev` solo debe usarse con base de datos de desarrollo.
- En producción se requiere HTTPS, `TUPA_COOKIE_SECURE=true` y un mecanismo real de identidad institucional (SSO/LDAP).
- La base de datos y el directorio de adjuntos deben respaldarse juntos.
- No se usan entidades JPA para el flujo transaccional: las consultas son SQL explícito en repositorios con `JdbcClient`; el catálogo usa Spring Data JPA sobre la vista `procedimiento_vigente`.

---

## 13. Estado del proyecto

- Flujo completo de trámites operativo (borrador → presentación → mesa → oficina → subsanación → resolución → cierre).
- Panel de administración con mantenimiento de procedimientos, versiones, requisitos, categorías, oficinas y usuarios.
- Reportes por estado y oficina, notificaciones para todos los roles.
- Swagger/OpenAPI, Actuator, Docker y CI configurados.
- Pendiente operativo: despliegue final en servidor en la nube y apertura del Pull Request al repositorio original.
