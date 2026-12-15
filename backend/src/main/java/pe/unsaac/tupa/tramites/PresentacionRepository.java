package pe.unsaac.tupa.tramites;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import pe.unsaac.tupa.notificaciones.NotificacionRepository;

@Repository
class PresentacionRepository {
    private static final String TRAMITE_PROPIO = """
            SELECT t.id, t.solicitante_id, c.nombre AS solicitante, c.correo,
                   t.version_procedimiento_id AS version_id, p.codigo AS procedimiento_codigo,
                   v.nombre AS procedimiento_nombre, o.nombre AS oficina, t.asunto, t.descripcion, t.estado,
                   t.revision, t.numero_expediente, t.presentado_en, t.cerrado_en
            FROM tramite t
            JOIN cuenta c ON c.id = t.solicitante_id
            JOIN version_procedimiento v ON v.id = t.version_procedimiento_id
            JOIN procedimiento p ON p.id = v.procedimiento_id
            JOIN oficina o ON o.id = v.oficina_id
            WHERE c.correo = :correo AND c.habilitada
            """;

    private final JdbcClient jdbc;
    private final NotificacionRepository notificaciones;

    PresentacionRepository(JdbcClient jdbc, NotificacionRepository notificaciones) {
        this.jdbc = jdbc;
        this.notificaciones = notificaciones;
    }

    Optional<Solicitud> buscar(String correo, String id, boolean bloquear) {
        String consulta = TRAMITE_PROPIO + " AND t.id = :id";
        if (bloquear) {
            consulta += " FOR UPDATE OF t";
        }
        return jdbc.sql(consulta).param("correo", correo).param("id", id).query(Solicitud.class).optional();
    }

    List<Constancia> listar(String correo) {
        return jdbc.sql(TRAMITE_PROPIO + " AND t.numero_expediente IS NOT NULL ORDER BY t.presentado_en DESC, t.id")
                .param("correo", correo).query(Solicitud.class).list().stream().map(Solicitud::constancia).toList();
    }

    boolean versionVigente(long version) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM procedimiento_vigente WHERE id = :version)")
                .param("version", version).query(Boolean.class).single();
    }

    long registrarMovimiento(Solicitud solicitud, Instant fecha) {
        var clave = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en)
                VALUES (:id, :responsable, 'PRESENTACION', 'BORRADOR', 'PRESENTADO', :fecha)
                """).param("id", solicitud.id()).param("responsable", solicitud.solicitanteId())
                .param("fecha", Timestamp.from(fecha)).update(clave, "id");
        var valor = clave.getKey();
        if (valor == null) {
            throw new IllegalStateException("El movimiento no devolvió su identificador");
        }
        notificaciones.registrar(valor.longValue(), solicitud.solicitanteId());
        return valor.longValue();
    }

    void marcarPresentado(String id, String numero, Instant fecha) {
        int filas = jdbc.sql("""
                UPDATE tramite SET estado = 'PRESENTADO', numero_expediente = :numero, presentado_en = :fecha,
                    actualizado_en = :fecha, revision = revision + 1
                WHERE id = :id AND estado = 'BORRADOR'
                """).param("id", id).param("numero", numero).param("fecha", Timestamp.from(fecha)).update();
        if (filas != 1) {
            throw new IllegalStateException("No se pudo confirmar la presentación del trámite");
        }
    }

    record Solicitud(String id, long solicitanteId, String solicitante, String correo, long versionId,
                     String procedimientoCodigo, String procedimientoNombre, String oficina, String asunto,
                     String descripcion, String estado, int revision, String numeroExpediente, Instant presentadoEn, Instant cerradoEn) {
        Constancia constancia() {
            return new Constancia(id, numeroExpediente, presentadoEn, procedimientoCodigo, procedimientoNombre,
                    solicitante, asunto, estado, cerradoEn);
        }
    }
}
