package pe.unsaac.tupa.tramites;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.MultiValueMap;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
class SubsanacionService {
    private final AtencionRepository atencion;
    private final SubsanacionRepository subsanaciones;
    private final AdjuntoRepository documentos;
    private final AdjuntoService archivos;
    private final AlmacenAdjuntos almacen;

    SubsanacionService(AtencionRepository atencion, SubsanacionRepository subsanaciones,
                       AdjuntoRepository documentos, AdjuntoService archivos, AlmacenAdjuntos almacen) {
        this.atencion = atencion;
        this.subsanaciones = subsanaciones;
        this.documentos = documentos;
        this.archivos = archivos;
        this.almacen = almacen;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    Pendiente pendiente(String correo, UUID id) {
        var expediente = expediente(correo, id);
        var observacion = observacionPendiente(expediente);
        var requeridos = new HashSet<>(subsanaciones.requisitos(observacion.id()));
        var correcciones = documentos.casillas(expediente.versionId(), expediente.id()).stream()
                .filter(casilla -> requeridos.contains(casilla.id())).map(AdjuntoService.CasillaDto::de).toList();
        return new Pendiente(expediente.numeroExpediente(), expediente.revision(), observacion, correcciones,
                AdjuntoService.MAX_ARCHIVO, AdjuntoService.MAX_TOTAL);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    SubsanacionRepository.Envio enviar(String correo, UUID id, long observacionId, int revision, String respuesta,
                                      MultiValueMap<String, MultipartFile> adjuntos) {
        var expediente = expediente(correo, id);
        var enviada = subsanaciones.enviada(expediente.id(), observacionId);
        if (enviada.isPresent()) {
            return enviada.get();
        }
        var observacion = observacionPendiente(expediente);
        if (observacion.id() != observacionId || expediente.revision() != revision) {
            throw problema(CONFLICT, "SUBSANACION_DESACTUALIZADA", "El expediente cambió desde que abriste la observación");
        }

        var requisitos = subsanaciones.requisitos(observacionId);
        var casillas = documentos.casillas(expediente.versionId(), expediente.id());
        var corregidos = obtenerCorrecciones(requisitos, adjuntos);
        comprobarDisponibilidad(casillas, corregidos);
        for (var casilla : casillas) {
            MultipartFile reemplazo = corregidos.get(casilla.id());
            if (reemplazo != null) {
                var nuevo = archivos.preparar(casilla, reemplazo);
                if (casilla.clave() != null) {
                    subsanaciones.archivar(observacionId, casilla);
                }
                documentos.guardar(expediente.id(), casilla.id(), nuevo);
            }
        }
        long movimiento = atencion.mover(expediente, expediente.solicitanteId(), "SUBSANACION", "EN_REVISION",
                null, respuesta.strip(), Instant.now().truncatedTo(ChronoUnit.MICROS));
        subsanaciones.vincular(movimiento, observacionId);
        return new SubsanacionRepository.Envio(movimiento, observacionId);
    }

    private AtencionRepository.Expediente expediente(String correo, UUID id) {
        return atencion.buscarDelSolicitante(id.toString(), correo).orElseThrow(
                () -> new ResponseStatusException(NOT_FOUND, "Expediente no disponible"));
    }

    private SubsanacionRepository.Observacion observacionPendiente(AtencionRepository.Expediente expediente) {
        if (!expediente.estado().equals("OBSERVADO")) {
            throw problema(CONFLICT, "SIN_OBSERVACION_PENDIENTE", "El expediente no tiene una observación pendiente");
        }
        return subsanaciones.ultima(expediente.id()).orElseThrow(
                () -> problema(CONFLICT, "SIN_OBSERVACION_PENDIENTE", "El expediente no tiene una observación pendiente"));
    }

    private static Map<Long, MultipartFile> obtenerCorrecciones(List<Long> requisitos,
                                                                MultiValueMap<String, MultipartFile> adjuntos) {
        if (adjuntos.size() != requisitos.size() || requisitos.stream().anyMatch(id -> {
            var archivos = adjuntos.get("requisito-" + id);
            return archivos == null || archivos.size() != 1 || archivos.getFirst().isEmpty();
        })) {
            throw problema(BAD_REQUEST, "ADJUNTOS_SOLICITADOS", "Adjunta exactamente un archivo por cada requisito solicitado");
        }
        return requisitos.stream().collect(Collectors.toMap(id -> id, id -> adjuntos.getFirst("requisito-" + id)));
    }

    private void comprobarDisponibilidad(List<AdjuntoRepository.Casilla> casillas, Map<Long, MultipartFile> reemplazos) {
        long total = 0;
        for (var casilla : casillas) {
            MultipartFile reemplazo = reemplazos.get(casilla.id());
            if (reemplazo != null) {
                total += reemplazo.getSize();
            } else if (casilla.clave() != null) {
                if (!almacen.disponible(casilla.clave(), casilla.tamano())) {
                    throw problema(CONFLICT, "ADJUNTO_NO_DISPONIBLE", "Un archivo previo del expediente no está disponible");
                }
                total += casilla.tamano();
            } else if (casilla.obligatorio()) {
                throw problema(CONFLICT, "ADJUNTO_NO_DISPONIBLE", "Falta un documento obligatorio del expediente");
            }
        }
        AdjuntoService.comprobarTotal(total);
    }

    private static ResponseStatusException problema(HttpStatus estado, String codigo, String mensaje) {
        var error = new ResponseStatusException(estado, mensaje);
        error.getBody().setProperty("codigo", codigo);
        return error;
    }

    record Pendiente(String numeroExpediente, int revision, SubsanacionRepository.Observacion observacion,
                     List<AdjuntoService.CasillaDto> requisitos, int maxArchivo, long maxTotal) {}
}
