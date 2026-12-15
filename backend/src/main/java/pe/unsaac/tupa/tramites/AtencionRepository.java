package pe.unsaac.tupa.tramites;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;
import pe.unsaac.tupa.notificaciones.NotificacionRepository;

import static org.springframework.http.HttpStatus.FORBIDDEN;

@Repository
class AtencionRepository {
    private static final String FILAS = """
            SELECT t.id, t.estado, t.numero_expediente, t.presentado_en, t.asunto,
                   c.nombre AS solicitante, v.nombre AS procedimiento_nombre
            FROM tramite t
            JOIN cuenta c ON c.id = t.solicitante_id
            JOIN version_procedimiento v ON v.id = t.version_procedimiento_id
            """;
    private static final String EXPEDIENTES = """
            SELECT t.id, t.estado, t.numero_expediente, t.presentado_en, t.revision, t.solicitante_id,
                   t.asunto, t.descripcion, t.version_procedimiento_id AS version_id,
                   c.nombre AS solicitante, p.codigo AS procedimiento_codigo, v.nombre AS procedimiento_nombre,
                   sugerida.id AS oficina_sugerida_id, sugerida.nombre AS oficina_sugerida,
                   actual.nombre AS oficina_actual
            FROM tramite t JOIN cuenta c ON c.id = t.solicitante_id
            JOIN version_procedimiento v ON v.id = t.version_procedimiento_id
            JOIN procedimiento p ON p.id = v.procedimiento_id
            JOIN oficina sugerida ON sugerida.id = v.oficina_id
            LEFT JOIN oficina actual ON actual.id = t.oficina_actual_id
            """;
    private final JdbcClient jdbc;
    private final NotificacionRepository notificaciones;

    AtencionRepository(JdbcClient jdbc, NotificacionRepository notificaciones) {
        this.jdbc = jdbc;
        this.notificaciones = notificaciones;
    }

    long operador(String correo) {
        return jdbc.sql("SELECT id FROM cuenta WHERE correo = :correo AND habilitada AND rol = 'MESA_PARTES'")
                .param("correo", correo).query(Long.class).optional()
                .orElseThrow(() -> new ResponseStatusException(FORBIDDEN, "Cuenta sin acceso a mesa de partes"));
    }

    List<Fila> bandeja() {
        return jdbc.sql(FILAS + """
                WHERE t.estado IN ('PRESENTADO', 'RECIBIDO') AND t.numero_expediente IS NOT NULL
                ORDER BY t.presentado_en, t.id
                """).query(Fila.class).list();
    }

    OperadorOficina operadorOficina(String correo) {
        return jdbc.sql("""
                SELECT id, oficina_id FROM cuenta WHERE correo = :correo AND habilitada AND rol = 'OFICINA'
                """).param("correo", correo).query(OperadorOficina.class).optional()
                .orElseThrow(() -> new ResponseStatusException(FORBIDDEN, "Cuenta sin acceso a una oficina"));
    }

    List<Fila> bandejaOficina(long oficina) {
        return jdbc.sql(FILAS + """
                WHERE t.oficina_actual_id = :oficina AND t.numero_expediente IS NOT NULL
                ORDER BY t.actualizado_en DESC, t.id
                """).param("oficina", oficina).query(Fila.class).list();
    }

    Optional<Expediente> buscarDeOficina(String id, long oficina, boolean bloquear) {
        String consulta = EXPEDIENTES + """
                WHERE t.id = :id AND t.oficina_actual_id = :oficina AND t.numero_expediente IS NOT NULL
                """;
        if (bloquear) {
            consulta += " FOR UPDATE OF t";
        }
        return jdbc.sql(consulta).param("id", id).param("oficina", oficina).query(Expediente.class).optional();
    }

    Optional<Expediente> buscar(String id, boolean bloquear) {
        String consulta = EXPEDIENTES + """
                WHERE t.id = :id AND t.numero_expediente IS NOT NULL
                  AND (t.estado IN ('PRESENTADO', 'RECIBIDO') OR EXISTS (
                    SELECT 1 FROM movimiento_tramite m
                    WHERE m.tramite_id = t.id AND m.accion = 'DERIVACION' AND m.estado_anterior = 'RECIBIDO'
                  ))
                """;
        if (bloquear) {
            consulta += " FOR UPDATE OF t";
        }
        return jdbc.sql(consulta).param("id", id).query(Expediente.class).optional();
    }

    Optional<Expediente> buscarDelSolicitante(String id, String correo) {
        return jdbc.sql(EXPEDIENTES + """
                WHERE t.id = :id AND c.correo = :correo AND c.habilitada AND c.rol = 'SOLICITANTE'
                  AND t.numero_expediente IS NOT NULL
                FOR UPDATE OF t
                """).param("id", id).param("correo", correo).query(Expediente.class).optional();
    }

    List<Oficina> oficinas() {
        return jdbc.sql("SELECT id, nombre FROM oficina ORDER BY nombre, id").query(Oficina.class).list();
    }

    boolean existeOficina(long id) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM oficina WHERE id = :id)")
                .param("id", id).query(Boolean.class).single();
    }

    long mover(Expediente expediente, long operador, String accion, String nuevoEstado,
               Long destino, String mensaje, Instant fecha) {
        jdbc.sql("""
                UPDATE tramite SET estado = :estado, oficina_actual_id = COALESCE(:oficina, oficina_actual_id),
                    cerrado_en = CASE WHEN :estado = 'CERRADO' THEN :fecha ELSE cerrado_en END,
                    actualizado_en = :fecha, revision = revision + 1
                WHERE id = :id
                """).param("estado", nuevoEstado).param("oficina", destino, java.sql.Types.BIGINT)
                .param("fecha", Timestamp.from(fecha)).param("id", expediente.id()).update();
        var clave = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior,
                    estado_nuevo, ocurrido_en, oficina_destino_id, mensaje)
                VALUES (:id, :responsable, :accion, :anterior, :estado, :fecha, :oficina, :mensaje)
                """).param("id", expediente.id()).param("responsable", operador).param("accion", accion)
                .param("anterior", expediente.estado()).param("estado", nuevoEstado)
                .param("fecha", Timestamp.from(fecha)).param("oficina", destino, java.sql.Types.BIGINT)
                .param("mensaje", mensaje, java.sql.Types.VARCHAR).update(clave, "id");
        var id = clave.getKey();
        if (id == null) {
            throw new IllegalStateException("No se obtuvo el identificador del movimiento");
        }
        notificaciones.registrar(id.longValue(), expediente.solicitanteId());
        return id.longValue();
    }

    record Fila(String id, String estado, String numeroExpediente, Instant presentadoEn,
                String asunto, String solicitante, String procedimientoNombre) {}
    record Oficina(long id, String nombre) {}
    record OperadorOficina(long id, long oficinaId) {}
    record Expediente(String id, String estado, String numeroExpediente, Instant presentadoEn, int revision, long solicitanteId,
                      String asunto, String descripcion, long versionId, String solicitante,
                      String procedimientoCodigo, String procedimientoNombre, long oficinaSugeridaId,
                      String oficinaSugerida, String oficinaActual) {}
}
