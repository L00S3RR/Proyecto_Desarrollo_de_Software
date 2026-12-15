package pe.unsaac.tupa.administracion;

import java.nio.charset.StandardCharsets;
import java.sql.Types;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.*;

@Service
class DirectorioService {
    private final JdbcClient jdbc;
    private final PasswordEncoder encoder;

    DirectorioService(JdbcClient jdbc, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.encoder = encoder;
    }

    List<Oficina> oficinas() {
        return jdbc.sql("SELECT id, nombre FROM oficina ORDER BY nombre, id").query(Oficina.class).list();
    }

    void crearOficina(String nombre) {
        jdbc.sql("INSERT INTO oficina (nombre) VALUES (:nombre)").param("nombre", nombre).update();
    }

    void renombrarOficina(long id, String nombre) {
        if (jdbc.sql("UPDATE oficina SET nombre = :nombre WHERE id = :id")
                .param("nombre", nombre).param("id", id).update() == 0 && !existeOficina(id)) {
            throw new ResponseStatusException(NOT_FOUND, "Oficina no disponible");
        }
    }

    List<Cuenta> cuentas() {
        return jdbc.sql("SELECT id, correo, nombre, rol, oficina_id, habilitada FROM cuenta ORDER BY nombre, id")
                .query(Cuenta.class).list();
    }

    void crearCuenta(DirectorioController.NuevaCuenta datos) {
        comprobarOficina(datos.rol(), datos.oficinaId());
        try {
            jdbc.sql("""
                    INSERT INTO cuenta (correo, nombre, rol, oficina_id, clave_hash)
                    VALUES (:correo, :nombre, :rol, :oficina, :clave)
                    """).param("correo", datos.correo().strip().toLowerCase(Locale.ROOT)).param("nombre", datos.nombre().strip())
                    .param("rol", datos.rol().name()).param("oficina", datos.oficinaId(), Types.BIGINT)
                    .param("clave", codificar(datos.clave())).update();
        } catch (DuplicateKeyException error) {
            throw new ResponseStatusException(CONFLICT, "Ya existe una cuenta con ese correo");
        }
    }

    @Transactional
    void editarCuenta(String actor, long id, DirectorioController.EdicionCuenta datos) {
        var administradores = jdbc.sql("""
                SELECT correo FROM cuenta WHERE rol = 'ADMINISTRADOR' AND habilitada ORDER BY id FOR UPDATE
                """).query(String.class).list();
        if (!administradores.contains(actor)) {
            throw new ResponseStatusException(FORBIDDEN, "Cuenta administradora no disponible");
        }
        var anterior = jdbc.sql("SELECT id, correo, nombre, rol, oficina_id, habilitada FROM cuenta WHERE id = :id FOR UPDATE")
                .param("id", id).query(Cuenta.class).optional().orElseThrow(
                        () -> new ResponseStatusException(NOT_FOUND, "Cuenta no disponible"));
        if (anterior.correo().equals(actor) && (datos.rol() != DirectorioController.Rol.ADMINISTRADOR || !datos.habilitada())) {
            throw new ResponseStatusException(CONFLICT, "Tu propia cuenta debe conservar el acceso de administración");
        }
        comprobarOficina(datos.rol(), datos.oficinaId());
        String hash = datos.clave() == null || datos.clave().isEmpty() ? null : codificar(datos.clave());
        boolean renovar = hash != null || anterior.habilitada() != datos.habilitada()
                || !anterior.rol().equals(datos.rol().name()) || !Objects.equals(anterior.oficinaId(), datos.oficinaId());
        jdbc.sql("""
                UPDATE cuenta SET nombre = :nombre, rol = :rol, oficina_id = :oficina, habilitada = :habilitada,
                    clave_hash = COALESCE(:clave, clave_hash), version_acceso = version_acceso + :renovar
                WHERE id = :id
                """).param("id", id).param("nombre", datos.nombre().strip()).param("rol", datos.rol().name())
                .param("oficina", datos.oficinaId(), Types.BIGINT).param("habilitada", datos.habilitada())
                .param("clave", hash, Types.VARCHAR).param("renovar", renovar ? 1 : 0).update();
    }

    private void comprobarOficina(DirectorioController.Rol rol, Long oficina) {
        if (rol == DirectorioController.Rol.OFICINA ? oficina == null || !existeOficina(oficina) : oficina != null) {
            throw new ResponseStatusException(BAD_REQUEST, "Asigna una oficina válida únicamente al personal de oficina");
        }
    }

    private boolean existeOficina(long id) {
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM oficina WHERE id = :id)").param("id", id).query(Boolean.class).single();
    }

    private String codificar(String clave) {
        int longitud = clave.getBytes(StandardCharsets.UTF_8).length;
        if (clave.isBlank() || longitud < 12 || longitud > 72) {
            throw new ResponseStatusException(BAD_REQUEST, "La contraseña debe tener entre 12 y 72 bytes");
        }
        return encoder.encode(clave);
    }

    record Cuenta(long id, String correo, String nombre, String rol, Long oficinaId, boolean habilitada) {}
    record Oficina(long id, String nombre) {}
}
