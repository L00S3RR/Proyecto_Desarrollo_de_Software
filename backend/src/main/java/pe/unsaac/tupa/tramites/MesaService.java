package pe.unsaac.tupa.tramites;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
class MesaService {
    private final AtencionRepository mesa;
    private final ConsultaAtencion consulta;
    private final AdjuntoService archivos;

    MesaService(AtencionRepository mesa, ConsultaAtencion consulta, AdjuntoService archivos) {
        this.mesa = mesa;
        this.consulta = consulta;
        this.archivos = archivos;
    }

    List<AtencionRepository.Fila> listar(String correo) {
        mesa.operador(correo);
        return mesa.bandeja();
    }

    List<AtencionRepository.Oficina> oficinas(String correo) {
        mesa.operador(correo);
        return mesa.oficinas();
    }

    @Transactional(readOnly = true)
    DetalleAtencion detalle(String correo, UUID id) {
        mesa.operador(correo);
        return consulta.detalle(buscar(id, false));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    DetalleAtencion recibir(String correo, UUID id, int revision) {
        long operador = mesa.operador(correo);
        var expediente = buscar(id, true);
        comprobar(expediente, revision, "PRESENTADO");
        mesa.mover(expediente, operador, "RECEPCION", "RECIBIDO", null, null, ahora());
        return consulta.detalle(buscar(id, false));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    DetalleAtencion derivar(String correo, UUID id, int revision, long oficina) {
        long operador = mesa.operador(correo);
        var expediente = buscar(id, true);
        comprobar(expediente, revision, "RECIBIDO");
        if (!mesa.existeOficina(oficina)) {
            throw new ResponseStatusException(NOT_FOUND, "Oficina no disponible");
        }
        mesa.mover(expediente, operador, "DERIVACION", "EN_REVISION", oficina, null, ahora());
        return consulta.detalle(buscar(id, false));
    }

    @Transactional
    AdjuntoService.Descarga descargar(String correo, UUID id, long requisito) {
        mesa.operador(correo);
        var expediente = buscar(id, true);
        return archivos.descargar(expediente.versionId(), expediente.id(), requisito);
    }

    private AtencionRepository.Expediente buscar(UUID id, boolean bloqueo) {
        return mesa.buscar(id.toString(), bloqueo).orElseThrow(
                () -> new ResponseStatusException(NOT_FOUND, "Expediente no disponible para mesa de partes"));
    }

    private static void comprobar(AtencionRepository.Expediente expediente, int revision, String estado) {
        if (expediente.revision() != revision || !expediente.estado().equals(estado)) {
            throw new ResponseStatusException(CONFLICT, "La recepción o derivación ya no está disponible para este estado");
        }
    }

    private static Instant ahora() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }

}
