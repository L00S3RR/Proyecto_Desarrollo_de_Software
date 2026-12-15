package pe.unsaac.tupa.reportes;

import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.FORBIDDEN;

@Repository
class ReporteRepository {
    private final JdbcClient jdbc;

    ReporteRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Acceso acceso(String correo) {
        return jdbc.sql("""
                SELECT rol, oficina_id FROM cuenta
                WHERE correo = :correo AND habilitada AND rol IN ('ADMINISTRADOR', 'OFICINA')
                """).param("correo", correo).query(Acceso.class).optional().orElseThrow(
                        () -> new ResponseStatusException(FORBIDDEN, "Cuenta sin permiso para consultar reportes"));
    }

    List<Oficina> oficinas(Long alcance) {
        return jdbc.sql("""
                SELECT id, nombre FROM oficina WHERE (:alcance IS NULL OR id = :alcance) ORDER BY nombre, id
                """).param("alcance", alcance, Types.BIGINT).query(Oficina.class).list();
    }

    List<Grupo> agrupar(Instant inicio, Instant fin, String estado, Long oficina) {
        String consulta = """
                SELECT t.estado, t.oficina_actual_id AS oficina_id, o.nombre AS oficina, COUNT(*) AS total
                FROM tramite t LEFT JOIN oficina o ON o.id = t.oficina_actual_id
                WHERE t.numero_expediente IS NOT NULL AND t.presentado_en >= :inicio AND t.presentado_en < :fin
                """;
        if (estado != null) {
            consulta += " AND t.estado = :estado";
        }
        if (oficina != null) {
            consulta += oficina == 0 ? " AND t.oficina_actual_id IS NULL" : " AND t.oficina_actual_id = :oficina";
        }
        var sentencia = jdbc.sql(consulta + " GROUP BY t.estado, t.oficina_actual_id, o.nombre")
                .param("inicio", Timestamp.from(inicio)).param("fin", Timestamp.from(fin));
        if (estado != null) {
            sentencia.param("estado", estado);
        }
        if (oficina != null && oficina > 0) {
            sentencia.param("oficina", oficina);
        }
        return sentencia.query(Grupo.class).list();
    }

    record Acceso(String rol, Long oficinaId) {}
    record Oficina(long id, String nombre) {}
    record Grupo(String estado, Long oficinaId, String oficina, long total) {}
}
