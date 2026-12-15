package pe.unsaac.tupa.tramites;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@Repository
class AdjuntoRepository {
    private final JdbcClient jdbc;

    AdjuntoRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    long version(String correo, String tramite, boolean bloquear) {
        return version(correo, tramite, bloquear, true);
    }

    long versionParaDescarga(String correo, String tramite) {
        return version(correo, tramite, true, false);
    }

    private long version(String correo, String tramite, boolean bloquear, boolean soloBorrador) {
        String consulta = """
                SELECT t.version_procedimiento_id FROM tramite t JOIN cuenta c ON t.solicitante_id = c.id
                WHERE t.id = :tramite AND c.correo = :correo AND c.habilitada
                """;
        if (soloBorrador) {
            consulta += " AND t.estado = 'BORRADOR'";
        }
        if (bloquear) {
            consulta += " FOR UPDATE OF t";
        }
        return jdbc.sql(consulta).param("tramite", tramite).param("correo", correo)
                .query(Long.class).optional().orElseThrow(
                        () -> new ResponseStatusException(NOT_FOUND, "Borrador no disponible"));
    }

    List<Casilla> casillas(long version, String tramite) {
        return jdbc.sql("""
                SELECT r.id, r.nombre, r.descripcion, r.obligatorio, r.formatos_permitidos,
                       d.clave, d.nombre AS archivo, d.tipo, d.tamano
                FROM requisito r
                LEFT JOIN documento_borrador d ON d.requisito_id = r.id AND d.tramite_id = :tramite
                WHERE r.version_id = :version
                ORDER BY r.orden, r.id
                """).param("version", version).param("tramite", tramite).query(Casilla.class).list();
    }

    void guardar(String tramite, long requisito, Archivo archivo) {
        jdbc.sql("""
                INSERT INTO documento_borrador (tramite_id, requisito_id, clave, nombre, tipo, tamano)
                VALUES (:tramite, :requisito, :clave, :nombre, :tipo, :tamano) AS nuevo
                ON DUPLICATE KEY UPDATE clave = nuevo.clave, nombre = nuevo.nombre,
                                        tipo = nuevo.tipo, tamano = nuevo.tamano
                """).param("tramite", tramite).param("requisito", requisito).param("clave", archivo.clave())
                .param("nombre", archivo.nombre()).param("tipo", archivo.tipo()).param("tamano", archivo.tamano())
                .update();
    }

    void quitar(String tramite, long requisito) {
        jdbc.sql("DELETE FROM documento_borrador WHERE tramite_id = :tramite AND requisito_id = :requisito")
                .param("tramite", tramite).param("requisito", requisito).update();
    }

    void registrarCambio(String tramite) {
        jdbc.sql("UPDATE tramite SET actualizado_en = CURRENT_TIMESTAMP(6), revision = revision + 1 WHERE id = :tramite")
                .param("tramite", tramite).update();
    }

    record Casilla(long id, String nombre, String descripcion, boolean obligatorio,
                   String formatosPermitidos, String clave, String archivo, String tipo, Long tamano) {}
    record Archivo(String clave, String nombre, String tipo, long tamano) {}
}
