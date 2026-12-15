package pe.unsaac.tupa.tramites;

import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
class PresentacionService {
    private static final ZoneId LIMA = ZoneId.of("America/Lima");
    private final PresentacionRepository repositorio;
    private final AdjuntoRepository adjuntos;
    private final AlmacenAdjuntos almacen;
    private final HistorialRepository historial;

    PresentacionService(PresentacionRepository repositorio, AdjuntoRepository adjuntos, AlmacenAdjuntos almacen,
                        HistorialRepository historial) {
        this.repositorio = repositorio;
        this.adjuntos = adjuntos;
        this.almacen = almacen;
        this.historial = historial;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    Revision revisar(String correo, UUID id) {
        var solicitud = buscar(correo, id, true);
        if (solicitud.numeroExpediente() != null) {
            return new Revision(null, List.of(), false, solicitud.constancia());
        }
        if (!solicitud.estado().equals("BORRADOR")) {
            throw new ResponseStatusException(NOT_FOUND, "Borrador no disponible");
        }
        var documentos = documentos(solicitud);
        var datos = new DatosRevision(solicitud.revision(), solicitud.procedimientoCodigo(), solicitud.procedimientoNombre(),
                solicitud.oficina(), solicitud.solicitante(), solicitud.correo(), solicitud.asunto(), solicitud.descripcion());
        return new Revision(datos, documentos, repositorio.versionVigente(solicitud.versionId()), null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    Constancia presentar(String correo, UUID id, int revision, boolean confirmada) {
        var solicitud = buscar(correo, id, true);
        if (solicitud.numeroExpediente() != null) {
            return solicitud.constancia();
        }
        if (!confirmada) {
            throw problema(BAD_REQUEST, "CONFIRMACION_REQUERIDA", "Confirma que revisaste la solicitud");
        }
        if (!solicitud.estado().equals("BORRADOR") || solicitud.revision() != revision) {
            throw problema(CONFLICT, "REVISION_CAMBIO", "El borrador cambió desde la última revisión");
        }
        if (!repositorio.versionVigente(solicitud.versionId())) {
            throw problema(CONFLICT, "PROCEDIMIENTO_NO_VIGENTE", "La ficha del procedimiento cambió o ya no está disponible");
        }
        if (documentos(solicitud).stream().anyMatch(DocumentoRevision::pendiente)) {
            throw problema(CONFLICT, "DOCUMENTOS_PENDIENTES", "Completa los documentos obligatorios o corrige los archivos no disponibles");
        }

        Instant fecha = Instant.now().truncatedTo(ChronoUnit.MICROS);
        long consecutivo = repositorio.registrarMovimiento(solicitud, fecha);
        String numero = String.format(Locale.ROOT, "TUPA-%d-%06d", fecha.atZone(LIMA).getYear(), consecutivo);
        repositorio.marcarPresentado(solicitud.id(), numero, fecha);
        return buscar(correo, id, false).constancia();
    }

    Constancia constancia(String correo, UUID id) {
        var solicitud = buscar(correo, id, false);
        if (solicitud.numeroExpediente() == null) {
            throw new ResponseStatusException(NOT_FOUND, "Constancia no disponible");
        }
        return solicitud.constancia();
    }

    List<Constancia> listar(String correo) {
        return repositorio.listar(correo);
    }

    List<HistorialRepository.Movimiento> movimientos(String correo, UUID id) {
        constancia(correo, id);
        return historial.visible(id.toString());
    }

    private PresentacionRepository.Solicitud buscar(String correo, UUID id, boolean bloquear) {
        return repositorio.buscar(correo, id.toString(), bloquear).orElseThrow(
                () -> new ResponseStatusException(NOT_FOUND, "Trámite no disponible"));
    }

    private List<DocumentoRevision> documentos(PresentacionRepository.Solicitud solicitud) {
        return adjuntos.casillas(solicitud.versionId(), solicitud.id()).stream()
                .map(casilla -> new DocumentoRevision(casilla.id(), casilla.nombre(), casilla.obligatorio(), casilla.archivo(),
                        casilla.clave() != null && almacen.disponible(casilla.clave(), casilla.tamano())))
                .toList();
    }

    private static ResponseStatusException problema(HttpStatus estado, String codigo, String mensaje) {
        var error = new ResponseStatusException(estado, mensaje);
        error.getBody().setProperty("codigo", codigo);
        return error;
    }

    record Revision(DatosRevision datos, List<DocumentoRevision> documentos, boolean vigente, Constancia constancia) {}

    record DatosRevision(int revision, String procedimientoCodigo, String procedimientoNombre, String oficina,
                         String solicitante, String correo, String asunto, String descripcion) {}

    record DocumentoRevision(long requisito, String nombre, boolean obligatorio, String archivo, boolean disponible) {
        boolean pendiente() {
            return !disponible && (obligatorio || archivo != null);
        }
    }
}
