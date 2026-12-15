package pe.unsaac.tupa.tramites;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class BorradorRepository {
    private static final String BORRADORES_PROPIOS = """
            SELECT t.id, p.codigo AS procedimiento_codigo, v.nombre AS procedimiento_nombre,
                   t.asunto, t.descripcion, t.revision, t.actualizado_en
            FROM tramite t
            JOIN cuenta c ON c.id = t.solicitante_id
            JOIN version_procedimiento v ON v.id = t.version_procedimiento_id
            JOIN procedimiento p ON p.id = v.procedimiento_id
            WHERE c.correo = :correo AND c.habilitada AND t.estado = 'BORRADOR'
            """;

    private final JdbcClient jdbc;

    BorradorRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Borrador> listar(String correo) {
        return jdbc.sql(BORRADORES_PROPIOS + " ORDER BY t.actualizado_en DESC, t.id")
                .param("correo", correo).query(Borrador.class).list();
    }

    Optional<Borrador> buscar(String correo, String id) {
        return jdbc.sql(BORRADORES_PROPIOS + " AND t.id = :id")
                .param("correo", correo).param("id", id).query(Borrador.class).optional();
    }

    boolean crear(String correo, String id, String codigo, String asunto, String descripcion) {
        return jdbc.sql("""
                INSERT INTO tramite (id, solicitante_id, version_procedimiento_id, asunto, descripcion)
                SELECT :id, c.id, p.id, :asunto, :descripcion
                FROM cuenta c JOIN procedimiento_vigente p ON p.codigo = :codigo
                WHERE c.correo = :correo AND c.habilitada
                """).param("id", id).param("correo", correo).param("codigo", codigo)
                .param("asunto", asunto).param("descripcion", descripcion).update() == 1;
    }

    boolean actualizar(String correo, String id, int revision, String asunto, String descripcion) {
        return jdbc.sql("""
                UPDATE tramite t JOIN cuenta c ON c.id = t.solicitante_id
                SET t.asunto = :asunto, t.descripcion = :descripcion, t.revision = t.revision + 1,
                    t.actualizado_en = CURRENT_TIMESTAMP(6)
                WHERE t.id = :id AND c.correo = :correo AND c.habilitada
                  AND t.estado = 'BORRADOR' AND t.revision = :revision
                """).param("id", id).param("correo", correo).param("revision", revision)
                .param("asunto", asunto).param("descripcion", descripcion).update() == 1;
    }
}
