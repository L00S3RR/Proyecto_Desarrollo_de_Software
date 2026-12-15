package pe.unsaac.tupa.identidad;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;

@Configuration
@Profile("dev")
class SeedTramitesDemo {
    @Bean
    ApplicationRunner prepararTramitesDemo(JdbcClient jdbc) {
        return args -> {
            long existentes = jdbc.sql("SELECT COUNT(*) FROM tramite").query(Long.class).single();
            if (existentes > 0) return;

            Long solicitante = jdbc.sql("SELECT id FROM cuenta WHERE correo = 'solicitante1@example.test'")
                    .query(Long.class).optional().orElse(null);
            Long mesa = jdbc.sql("SELECT id FROM cuenta WHERE correo = 'mesa@example.test'")
                    .query(Long.class).optional().orElse(null);
            Long oficina1 = jdbc.sql("SELECT id FROM cuenta WHERE correo = 'oficina-academica@example.test'")
                    .query(Long.class).optional().orElse(null);
            Long oficina2 = jdbc.sql("SELECT id FROM cuenta WHERE correo = 'oficina-administrativa@example.test'")
                    .query(Long.class).optional().orElse(null);
            if (solicitante == null || mesa == null || oficina1 == null || oficina2 == null) return;

            Long version1 = jdbc.sql("SELECT id FROM version_procedimiento WHERE procedimiento_id = 1 ORDER BY version DESC LIMIT 1")
                    .query(Long.class).optional().orElse(null);
            Long version2 = jdbc.sql("SELECT id FROM version_procedimiento WHERE procedimiento_id = 2 ORDER BY version DESC LIMIT 1")
                    .query(Long.class).optional().orElse(null);
            if (version1 == null || version2 == null) return;

            Instant ahora = Instant.now().truncatedTo(ChronoUnit.MICROS);

            // Trámite 1: Presentado y derivado a oficina 1 (EN_REVISION)
            String id1 = UUID.randomUUID().toString();
            jdbc.sql("""
                    INSERT INTO tramite (id, solicitante_id, version_procedimiento_id, estado, asunto, descripcion,
                        revision, creado_en, actualizado_en, numero_expediente, presentado_en, oficina_actual_id)
                    VALUES (:id, :sol, :ver, 'EN_REVISION', 'Constancia de estudios demo',
                        'Solicitud de constancia para ejemplo de reportes.', 2, :f, :f, 'TUPA-2026-000001', :f, 1)
                    """).param("id", id1).param("sol", solicitante).param("ver", version1)
                    .param("f", Timestamp.from(ahora.minus(2, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en)
                    VALUES (:id, :sol, 'PRESENTACION', 'BORRADOR', 'PRESENTADO', :f)
                    """).param("id", id1).param("sol", solicitante)
                    .param("f", Timestamp.from(ahora.minus(2, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en, oficina_destino_id)
                    VALUES (:id, :mesa, 'DERIVACION', 'RECIBIDO', 'EN_REVISION', :f, 1)
                    """).param("id", id1).param("mesa", mesa)
                    .param("f", Timestamp.from(ahora.minus(1, ChronoUnit.DAYS))).update();

            // Trámite 2: Resuelto en oficina 2
            String id2 = UUID.randomUUID().toString();
            jdbc.sql("""
                    INSERT INTO tramite (id, solicitante_id, version_procedimiento_id, estado, asunto, descripcion,
                        revision, creado_en, actualizado_en, numero_expediente, presentado_en, oficina_actual_id)
                    VALUES (:id, :sol, :ver, 'RESUELTO', 'Acceso a información demo',
                        'Solicitud administrativa resuelta para ejemplo.', 2, :f, :f, 'TUPA-2026-000002', :f, 2)
                    """).param("id", id2).param("sol", solicitante).param("ver", version2)
                    .param("f", Timestamp.from(ahora.minus(3, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en)
                    VALUES (:id, :sol, 'PRESENTACION', 'BORRADOR', 'PRESENTADO', :f)
                    """).param("id", id2).param("sol", solicitante)
                    .param("f", Timestamp.from(ahora.minus(3, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en, oficina_destino_id)
                    VALUES (:id, :mesa, 'DERIVACION', 'RECIBIDO', 'EN_REVISION', :f, 2)
                    """).param("id", id2).param("mesa", mesa)
                    .param("f", Timestamp.from(ahora.minus(2, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en, mensaje)
                    VALUES (:id, :ofi, 'RESOLUCION', 'EN_REVISION', 'RESUELTO', :f, 'Solicitud atendida favorablemente.')
                    """).param("id", id2).param("ofi", oficina2)
                    .param("f", Timestamp.from(ahora.minus(1, ChronoUnit.DAYS))).update();

            // Trámite 3: Cerrado en oficina 1
            String id3 = UUID.randomUUID().toString();
            jdbc.sql("""
                    INSERT INTO tramite (id, solicitante_id, version_procedimiento_id, estado, asunto, descripcion,
                        revision, creado_en, actualizado_en, numero_expediente, presentado_en, oficina_actual_id, cerrado_en)
                    VALUES (:id, :sol, :ver, 'CERRADO', 'Constancia de estudios cerrada',
                        'Trámite cerrado y archivado para ejemplo de reportes.', 3, :f, :f, 'TUPA-2026-000003', :f, 1, :f)
                    """).param("id", id3).param("sol", solicitante).param("ver", version1)
                    .param("f", Timestamp.from(ahora.minus(5, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en)
                    VALUES (:id, :sol, 'PRESENTACION', 'BORRADOR', 'PRESENTADO', :f)
                    """).param("id", id3).param("sol", solicitante)
                    .param("f", Timestamp.from(ahora.minus(5, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en, oficina_destino_id)
                    VALUES (:id, :mesa, 'DERIVACION', 'RECIBIDO', 'EN_REVISION', :f, 1)
                    """).param("id", id3).param("mesa", mesa)
                    .param("f", Timestamp.from(ahora.minus(4, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en, mensaje)
                    VALUES (:id, :ofi, 'RESOLUCION', 'EN_REVISION', 'RESUELTO', :f, 'Resolución emitida.')
                    """).param("id", id3).param("ofi", oficina1)
                    .param("f", Timestamp.from(ahora.minus(3, ChronoUnit.DAYS))).update();
            jdbc.sql("""
                    INSERT INTO movimiento_tramite (tramite_id, responsable_id, accion, estado_anterior, estado_nuevo, ocurrido_en)
                    VALUES (:id, :ofi, 'CIERRE', 'RESUELTO', 'CERRADO', :f)
                    """).param("id", id3).param("ofi", oficina1)
                    .param("f", Timestamp.from(ahora.minus(2, ChronoUnit.DAYS))).update();
        };
    }
}
