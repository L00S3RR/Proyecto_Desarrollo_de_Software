package pe.unsaac.tupa.catalogo;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin")
@Transactional
class AdminMantenimientoController {
    private final JdbcClient jdbc;
    private final PasswordEncoder encoder;

    AdminMantenimientoController(JdbcClient jdbc, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.encoder = encoder;
    }

    // ---------- Categorías ----------
    @GetMapping("/categorias")
    List<Fila> categorias() {
        return jdbc.sql("SELECT id, codigo, nombre FROM categoria ORDER BY nombre, id")
                .query(Fila.class).list();
    }

    @PostMapping("/categorias")
    @ResponseStatus(HttpStatus.CREATED)
    Fila crearCategoria(@Valid @RequestBody NuevaCategoria datos) {
        var clave = new GeneratedKeyHolder();
        try {
            jdbc.sql("INSERT INTO categoria (codigo, nombre) VALUES (:codigo, :nombre)")
                    .param("codigo", datos.codigo()).param("nombre", datos.nombre())
                    .update(clave, "id");
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una categoría con ese código");
        }
        return new Fila(clave.getKey().longValue(), datos.codigo(), datos.nombre());
    }

    @PutMapping("/categorias/{id}")
    Fila actualizarCategoria(@PathVariable long id, @Valid @RequestBody EdicionNombre datos) {
        int filas = jdbc.sql("UPDATE categoria SET nombre = :nombre WHERE id = :id")
                .param("id", id).param("nombre", datos.nombre()).update();
        if (filas != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Categoría no disponible");
        }
        return jdbc.sql("SELECT id, codigo, nombre FROM categoria WHERE id = :id")
                .param("id", id).query(Fila.class).single();
    }

    @DeleteMapping("/categorias/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void eliminarCategoria(@PathVariable long id) {
        int filas = jdbc.sql("DELETE FROM categoria WHERE id = :id").param("id", id).update();
        if (filas != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Categoría no disponible");
        }
    }

    // ---------- Oficinas ----------
    @GetMapping("/oficinas")
    List<Fila> oficinas() {
        return jdbc.sql("SELECT id, '' AS codigo, nombre FROM oficina ORDER BY nombre, id")
                .query(Fila.class).list();
    }

    @PostMapping("/oficinas")
    @ResponseStatus(HttpStatus.CREATED)
    Fila crearOficina(@Valid @RequestBody EdicionNombre datos) {
        var clave = new GeneratedKeyHolder();
        jdbc.sql("INSERT INTO oficina (nombre) VALUES (:nombre)")
                .param("nombre", datos.nombre()).update(clave, "id");
        return new Fila(clave.getKey().longValue(), "", datos.nombre());
    }

    @PutMapping("/oficinas/{id}")
    Fila actualizarOficina(@PathVariable long id, @Valid @RequestBody EdicionNombre datos) {
        int filas = jdbc.sql("UPDATE oficina SET nombre = :nombre WHERE id = :id")
                .param("id", id).param("nombre", datos.nombre()).update();
        if (filas != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Oficina no disponible");
        }
        return new Fila(id, "", datos.nombre());
    }

    // ---------- Requisitos por versión ----------
    @GetMapping("/versiones/{versionId}/requisitos")
    List<RequisitoFila> requisitos(@PathVariable long versionId) {
        return jdbc.sql("""
                SELECT id, nombre, descripcion, obligatorio, formatos_permitidos, orden
                FROM requisito WHERE version_id = :version ORDER BY orden, id
                """).param("version", versionId).query(RequisitoFila.class).list();
    }

    @PostMapping("/versiones/{versionId}/requisitos")
    @ResponseStatus(HttpStatus.CREATED)
    RequisitoFila crearRequisito(@PathVariable long versionId, @Valid @RequestBody NuevoRequisito datos) {
        if (!jdbc.sql("SELECT EXISTS (SELECT 1 FROM version_procedimiento WHERE id = :id)")
                .param("id", versionId).query(Boolean.class).single()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Versión no disponible");
        }
        var clave = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO requisito (version_id, nombre, descripcion, obligatorio, formatos_permitidos, orden)
                VALUES (:version, :nombre, :descripcion, :obligatorio, :formatos, :orden)
                """).param("version", versionId).param("nombre", datos.nombre())
                .param("descripcion", datos.descripcion()).param("obligatorio", datos.obligatorio())
                .param("formatos", datos.formatosPermitidos()).param("orden", datos.orden())
                .update(clave, "id");
        return new RequisitoFila(clave.getKey().longValue(), datos.nombre(), datos.descripcion(),
                datos.obligatorio(), datos.formatosPermitidos(), datos.orden());
    }

    @PutMapping("/requisitos/{id}")
    RequisitoFila actualizarRequisito(@PathVariable long id, @Valid @RequestBody NuevoRequisito datos) {
        int filas = jdbc.sql("""
                UPDATE requisito SET nombre = :nombre, descripcion = :descripcion,
                    obligatorio = :obligatorio, formatos_permitidos = :formatos, orden = :orden
                WHERE id = :id
                """).param("id", id).param("nombre", datos.nombre()).param("descripcion", datos.descripcion())
                .param("obligatorio", datos.obligatorio()).param("formatos", datos.formatosPermitidos())
                .param("orden", datos.orden()).update();
        if (filas != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Requisito no disponible");
        }
        return new RequisitoFila(id, datos.nombre(), datos.descripcion(), datos.obligatorio(),
                datos.formatosPermitidos(), datos.orden());
    }

    @DeleteMapping("/requisitos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void eliminarRequisito(@PathVariable long id) {
        int filas = jdbc.sql("DELETE FROM requisito WHERE id = :id").param("id", id).update();
        if (filas != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Requisito no disponible");
        }
    }

    // ---------- Usuarios ----------
    @GetMapping("/usuarios")
    List<UsuarioFila> usuarios() {
        return jdbc.sql("""
                SELECT c.id, c.correo, c.nombre, c.rol, c.oficina_id, o.nombre AS oficina, c.habilitada
                FROM cuenta c LEFT JOIN oficina o ON o.id = c.oficina_id
                ORDER BY c.correo
                """).query(UsuarioFila.class).list();
    }

    @PostMapping("/usuarios")
    @ResponseStatus(HttpStatus.CREATED)
    UsuarioFila crearUsuario(@Valid @RequestBody NuevoUsuario datos) {
        validarRolOficina(datos.rol(), datos.oficinaId());
        var clave = new GeneratedKeyHolder();
        try {
            jdbc.sql("""
                    INSERT INTO cuenta (correo, nombre, clave_hash, rol, oficina_id, habilitada)
                    VALUES (:correo, :nombre, :hash, :rol, :oficina, TRUE)
                    """).param("correo", datos.correo().strip().toLowerCase())
                    .param("nombre", datos.nombre()).param("hash", encoder.encode(datos.clave()))
                    .param("rol", datos.rol())
                    .param("oficina", datos.oficinaId(), java.sql.Types.BIGINT)
                    .update(clave, "id");
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una cuenta con ese correo");
        }
        return usuario(clave.getKey().longValue());
    }

    @PutMapping("/usuarios/{id}/habilitacion")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void habilitar(@PathVariable long id, @RequestParam boolean habilitada) {
        int filas = jdbc.sql("UPDATE cuenta SET habilitada = :hab WHERE id = :id")
                .param("id", id).param("hab", habilitada).update();
        if (filas != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no disponible");
        }
    }

    @PutMapping("/usuarios/{id}/clave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cambiarClave(@PathVariable long id, @Valid @RequestBody NuevaClave datos) {
        int filas = jdbc.sql("UPDATE cuenta SET clave_hash = :hash WHERE id = :id")
                .param("id", id).param("hash", encoder.encode(datos.clave())).update();
        if (filas != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no disponible");
        }
    }

    private UsuarioFila usuario(long id) {
        return jdbc.sql("""
                SELECT c.id, c.correo, c.nombre, c.rol, c.oficina_id, o.nombre AS oficina, c.habilitada
                FROM cuenta c LEFT JOIN oficina o ON o.id = c.oficina_id
                WHERE c.id = :id
                """).param("id", id).query(UsuarioFila.class).single();
    }

    private static void validarRolOficina(String rol, Long oficinaId) {
        if ("OFICINA".equals(rol) && oficinaId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El rol OFICINA requiere oficinaId");
        }
        if (!"OFICINA".equals(rol) && oficinaId != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Solo OFICINA puede tener oficinaId");
        }
    }

    record Fila(long id, String codigo, String nombre) {}
    record RequisitoFila(long id, String nombre, String descripcion, boolean obligatorio,
                         String formatosPermitidos, int orden) {}
    record UsuarioFila(long id, String correo, String nombre, String rol, Long oficinaId,
                       String oficina, boolean habilitada) {}
    record NuevaCategoria(@NotBlank @Size(max = 40) String codigo,
                          @NotBlank @Size(max = 100) String nombre) {}
    record EdicionNombre(@NotBlank @Size(max = 150) String nombre) {}
    record NuevoRequisito(@NotBlank @Size(max = 160) String nombre,
                          @NotBlank @Size(max = 1000) String descripcion,
                          @NotNull Boolean obligatorio,
                          @Size(max = 120) String formatosPermitidos,
                          @NotNull @Positive Integer orden) {}
    record NuevoUsuario(@NotBlank @Size(max = 254) String correo,
                        @NotBlank @Size(max = 120) String nombre,
                        @NotBlank @Size(min = 12, max = 72) String clave,
                        @NotBlank String rol,
                        Long oficinaId) {}
    record NuevaClave(@NotBlank @Size(min = 12, max = 72) String clave) {}
}
