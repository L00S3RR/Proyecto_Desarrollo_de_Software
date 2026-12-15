package pe.unsaac.tupa.tramites;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class SubsanacionRepository {
    private final JdbcClient jdbc;

    SubsanacionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Observacion> ultima(String tramite) {
        return jdbc.sql("""
                SELECT id, mensaje FROM movimiento_tramite
                WHERE tramite_id = :tramite AND accion = 'OBSERVACION'
                ORDER BY id DESC LIMIT 1
                """).param("tramite", tramite).query(Observacion.class).optional();
    }

    List<Long> requisitos(long observacion) {
        return jdbc.sql("SELECT requisito_id FROM observacion_requisito WHERE observacion_id = :id")
                .param("id", observacion).query(Long.class).list();
    }

    void pedir(long observacion, List<Long> requisitos) {
        for (long requisito : requisitos) {
            jdbc.sql("INSERT INTO observacion_requisito (observacion_id, requisito_id) VALUES (:id, :requisito)")
                    .param("id", observacion).param("requisito", requisito).update();
        }
    }

    void archivar(long observacion, AdjuntoRepository.Casilla anterior) {
        jdbc.sql("""
                INSERT INTO documento_version_anterior (observacion_id, requisito_id, clave, nombre, tipo, tamano)
                VALUES (:observacion, :requisito, :clave, :nombre, :tipo, :tamano)
                """).param("observacion", observacion).param("requisito", anterior.id()).param("clave", anterior.clave())
                .param("nombre", anterior.archivo()).param("tipo", anterior.tipo()).param("tamano", anterior.tamano())
                .update();
    }

    Optional<Envio> enviada(String tramite, long observacion) {
        return jdbc.sql("""
                SELECT id, subsanacion_de_id AS observacion_id FROM movimiento_tramite
                WHERE tramite_id = :tramite AND subsanacion_de_id = :observacion
                """).param("tramite", tramite).param("observacion", observacion).query(Envio.class).optional();
    }

    void vincular(long movimiento, long observacion) {
        jdbc.sql("UPDATE movimiento_tramite SET subsanacion_de_id = :observacion WHERE id = :movimiento")
                .param("movimiento", movimiento).param("observacion", observacion).update();
    }

    record Observacion(long id, String mensaje) {}
    record Envio(long id, long observacionId) {}
}
