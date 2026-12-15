package pe.unsaac.tupa.tramites;

import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class HistorialRepository {
    private final JdbcClient jdbc;

    HistorialRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Movimiento> visible(String tramite) {
        return jdbc.sql("""
                SELECT m.accion, m.estado_nuevo AS estado, m.ocurrido_en, o.nombre AS oficina_destino, m.mensaje
                FROM movimiento_tramite m LEFT JOIN oficina o ON o.id = m.oficina_destino_id
                WHERE m.tramite_id = :tramite
                  AND m.accion IN ('PRESENTACION', 'RECEPCION', 'DERIVACION', 'OBSERVACION', 'SUBSANACION', 'RESOLUCION', 'CIERRE')
                ORDER BY m.ocurrido_en, m.id
                """).param("tramite", tramite).query(Movimiento.class).list();
    }

    record Movimiento(String accion, String estado, Instant ocurridoEn, String oficinaDestino, String mensaje) {}
}
