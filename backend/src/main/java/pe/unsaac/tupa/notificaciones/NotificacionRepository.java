package pe.unsaac.tupa.notificaciones;

import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class NotificacionRepository {
    private static final String NOTIFICACIONES = """
            notificacion n JOIN cuenta c ON c.id = n.destinatario_id
            JOIN movimiento_tramite m ON m.id = n.movimiento_id
            JOIN tramite t ON t.id = m.tramite_id AND t.solicitante_id = n.destinatario_id
            """;
    private static final String ACCESO = """
            WHERE c.correo = :correo AND c.habilitada AND c.rol = 'SOLICITANTE'
            """;

    private final JdbcClient jdbc;

    NotificacionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrar(long movimiento, long destinatario) {
        jdbc.sql("INSERT INTO notificacion (movimiento_id, destinatario_id) VALUES (:movimiento, :destinatario)")
                .param("movimiento", movimiento).param("destinatario", destinatario).update();
    }

    List<Aviso> listar(String correo, boolean soloNoLeidas, int limite, long desplazamiento) {
        String filtro = soloNoLeidas ? " AND n.leida_en IS NULL" : "";
        return jdbc.sql("""
                SELECT n.movimiento_id AS id, m.tramite_id, t.numero_expediente, t.asunto,
                       m.accion, m.ocurrido_en, n.leida_en, m.mensaje, o.nombre AS oficina_destino
                """ + "FROM " + NOTIFICACIONES + " LEFT JOIN oficina o ON o.id = m.oficina_destino_id " + ACCESO
                + filtro + " ORDER BY m.ocurrido_en DESC, n.movimiento_id DESC LIMIT :limite OFFSET :desplazamiento")
                .param("correo", correo).param("limite", limite).param("desplazamiento", desplazamiento)
                .query(Aviso.class).list();
    }

    long contarNoLeidas(String correo) {
        return jdbc.sql("SELECT COUNT(*) FROM " + NOTIFICACIONES + ACCESO + " AND n.leida_en IS NULL")
                .param("correo", correo).query(Long.class).single();
    }

    boolean marcarLeida(String correo, long id) {
        int filas = jdbc.sql("UPDATE " + NOTIFICACIONES + " SET n.leida_en = CURRENT_TIMESTAMP(6) " + ACCESO
                + " AND n.movimiento_id = :id AND n.leida_en IS NULL")
                .param("correo", correo).param("id", id).update();
        if (filas == 1) {
            return true;
        }
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM " + NOTIFICACIONES + ACCESO + " AND n.movimiento_id = :id)")
                .param("correo", correo).param("id", id).query(Boolean.class).single();
    }

    record Aviso(long id, String tramiteId, String numeroExpediente, String asunto, String accion,
                 Instant ocurridoEn, Instant leidaEn, String mensaje, String oficinaDestino) {}
}
