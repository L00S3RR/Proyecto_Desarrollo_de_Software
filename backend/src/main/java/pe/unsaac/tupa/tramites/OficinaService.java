package pe.unsaac.tupa.tramites;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.HashSet;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Service
class OficinaService {
    private final AtencionRepository repositorio;
    private final ConsultaAtencion consulta;
    private final AdjuntoService archivos;
    private final AdjuntoRepository documentos;
    private final SubsanacionRepository subsanaciones;

    OficinaService(AtencionRepository repositorio, ConsultaAtencion consulta, AdjuntoService archivos,
                   AdjuntoRepository documentos, SubsanacionRepository subsanaciones) {
        this.repositorio = repositorio;
        this.consulta = consulta;
        this.archivos = archivos;
        this.documentos = documentos;
        this.subsanaciones = subsanaciones;
    }

    List<AtencionRepository.Fila> listar(String correo) {
        var operador = repositorio.operadorOficina(correo);
        return repositorio.bandejaOficina(operador.oficinaId());
    }

    @Transactional(readOnly = true)
    DetalleAtencion detalle(String correo, UUID id) {
        var operador = repositorio.operadorOficina(correo);
        return consulta.detalle(buscar(id, operador.oficinaId(), false));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    DetalleAtencion decidir(String correo, UUID id, int revision, String mensaje, Decision decision, List<Long> requisitos) {
        var operador = repositorio.operadorOficina(correo);
        var expediente = buscar(id, operador.oficinaId(), true);
        if (expediente.revision() != revision || !expediente.estado().equals(decision.origen)) {
            throw new ResponseStatusException(CONFLICT, "El estado actual del expediente no permite esta acción o el detalle cambió");
        }
        if (!requisitos.isEmpty()) {
            var posibles = documentos.casillas(expediente.versionId(), expediente.id()).stream()
                    .map(AdjuntoRepository.Casilla::id).toList();
            if (new HashSet<>(requisitos).size() != requisitos.size() || !posibles.containsAll(requisitos)) {
                throw new ResponseStatusException(BAD_REQUEST, "Selecciona requisitos de este procedimiento");
            }
        }
        long movimiento = repositorio.mover(expediente, operador.id(), decision.name(), decision.estado, null,
                mensaje, Instant.now().truncatedTo(ChronoUnit.MICROS));
        subsanaciones.pedir(movimiento, requisitos);
        return consulta.detalle(buscar(id, operador.oficinaId(), false));
    }

    @Transactional
    AdjuntoService.Descarga descargar(String correo, UUID id, long requisito) {
        var operador = repositorio.operadorOficina(correo);
        var expediente = buscar(id, operador.oficinaId(), true);
        return archivos.descargar(expediente.versionId(), expediente.id(), requisito);
    }

    private AtencionRepository.Expediente buscar(UUID id, long oficina, boolean bloqueo) {
        return repositorio.buscarDeOficina(id.toString(), oficina, bloqueo).orElseThrow(
                () -> new ResponseStatusException(NOT_FOUND, "Expediente no disponible en esta oficina"));
    }

    enum Decision {
        OBSERVACION("EN_REVISION", "OBSERVADO"),
        RESOLUCION("EN_REVISION", "RESUELTO"),
        CIERRE("RESUELTO", "CERRADO");

        private final String origen;
        private final String estado;

        Decision(String origen, String estado) {
            this.origen = origen;
            this.estado = estado;
        }
    }
}
